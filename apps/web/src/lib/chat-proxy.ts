const MAX_REQUEST_BYTES = 16 * 1024;
const visitorCookie = /^(?:__Host-)?luxora_chat_visitor=[A-Za-z0-9_-]{43}$/;

export function createChatProxy(options: { baseUrl: string; fetcher?: typeof fetch }) {
  const fetcher = options.fetcher ?? fetch;
  return async (request: Request): Promise<Response> => {
    const origin = new URL(request.url).origin;
    const error = (status: number, message: string) =>
      Response.json({ error: { message } }, { status, headers: { 'Cache-Control': 'no-store' } });
    if (request.method !== 'POST') return error(405, 'Method not allowed.');
    if (request.headers.get('origin') !== origin)
      return error(403, 'Request origin is not allowed.');
    if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? ''))
      return error(415, 'Send the message as JSON.');
    const length = Number(request.headers.get('content-length'));
    if (Number.isFinite(length) && length > MAX_REQUEST_BYTES)
      return error(413, 'The chat request is too large.');
    try {
      const chunks: Uint8Array[] = [];
      let size = 0;
      const reader = request.body?.getReader();
      if (reader) {
        try {
          while (true) {
            const part = await reader.read();
            if (part.done) break;
            size += part.value.byteLength;
            if (size > MAX_REQUEST_BYTES) {
              await reader.cancel();
              return error(413, 'The chat request is too large.');
            }
            chunks.push(part.value);
          }
        } finally {
          reader.releaseLock();
        }
      }
      const body = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        body.set(chunk, offset);
        offset += chunk.byteLength;
      }
      const headers = new Headers({
        Origin: origin,
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      });
      const authorization = request.headers.get('authorization');
      if (authorization) headers.set('Authorization', authorization);
      const cookies = (request.headers.get('cookie') ?? '')
        .split(';')
        .map((cookie) => cookie.trim())
        .filter((cookie) => visitorCookie.test(cookie));
      if (cookies.length) headers.set('Cookie', cookies.join('; '));
      const upstream = await fetcher(`${options.baseUrl.replace(/\/+$/, '')}/rag/recommend`, {
        method: 'POST',
        headers,
        body,
        redirect: 'manual',
        cache: 'no-store',
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(95_000)]),
      });
      const outgoing = new Headers({
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      });
      for (const name of ['content-type', 'retry-after', 'x-request-id']) {
        const value = upstream.headers.get(name);
        if (value) outgoing.set(name, value);
      }
      for (const cookie of upstream.headers.getSetCookie()) {
        if (
          visitorCookie.test((cookie.split(';')[0] ?? '').trim()) &&
          !/;\s*domain\s*=/i.test(cookie)
        )
          outgoing.append('Set-Cookie', cookie);
      }
      return new Response(upstream.body, { status: upstream.status, headers: outgoing });
    } catch {
      return error(503, 'The advisor is temporarily unavailable. Please retry.');
    }
  };
}
