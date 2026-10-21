import { apiBase } from '../../../../lib/api-config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const allowed = new Map([
  ['csrf', 'GET'],
  ['providers', 'GET'],
  ['login', 'POST'],
  ['register', 'POST'],
  ['refresh-token', 'POST'],
  ['logout', 'POST'],
  ['oauth/exchange', 'POST'],
  ['google', 'GET'],
  ['google/callback', 'GET'],
  ['password/forgot', 'POST'],
  ['password/reset', 'POST'],
  ['email/verify', 'POST'],
  ['email/request', 'POST'],
]);
async function proxy(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const path = (await context.params).path.join('/');
  if (allowed.get(path) !== request.method)
    return Response.json({ error: { message: 'Not found.' } }, { status: 404 });
  const incoming = new URL(request.url);
  const origin = request.headers.get('origin');
  if (request.method === 'POST' && origin !== incoming.origin)
    return Response.json({ error: { message: 'Request origin is not allowed.' } }, { status: 403 });
  const headers = new Headers({ Origin: incoming.origin });
  for (const key of ['cookie', 'content-type', 'x-csrf-token']) {
    const value = request.headers.get(key);
    if (value) headers.set(key, value);
  }
  if (Number(request.headers.get('content-length') ?? 0) > 64 * 1024)
    return Response.json({ error: { message: 'Request is too large.' } }, { status: 413 });
  try {
    const body = request.method === 'POST' ? await request.text() : undefined;
    if (body && new TextEncoder().encode(body).byteLength > 64 * 1024)
      return Response.json({ error: { message: 'Request is too large.' } }, { status: 413 });
    const upstream = await fetch(`${apiBase}/auth/${path}${incoming.search}`, {
      method: request.method,
      headers,
      body,
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(30_000),
    });
    const outgoing = new Headers({ 'Cache-Control': 'no-store' });
    for (const key of ['content-type', 'location', 'retry-after', 'x-request-id']) {
      const value = upstream.headers.get(key);
      if (value) outgoing.set(key, value);
    }
    for (const cookie of upstream.headers.getSetCookie()) outgoing.append('Set-Cookie', cookie);
    return new Response(upstream.body, { status: upstream.status, headers: outgoing });
  } catch {
    return Response.json(
      {
        error: {
          code: 'DEPENDENCY_UNAVAILABLE',
          message: 'Sign-in is temporarily unavailable. Please retry.',
        },
      },
      { status: 503 },
    );
  }
}
export const GET = proxy;
export const POST = proxy;
