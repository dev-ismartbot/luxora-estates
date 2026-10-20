import { apiBase } from '../../../lib/api-config';
import { randomUUID } from 'node:crypto';

const MAX_MULTIPART_BYTES = 30 * 1024 * 1024 + 64 * 1024;

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request): Promise<Response> {
  const length = Number(request.headers.get('content-length'));
  if (Number.isFinite(length) && length > MAX_MULTIPART_BYTES)
    return Response.json(
      {
        error: { code: 'PAYLOAD_TOO_LARGE', message: 'The uploaded file is too large.' },
        requestId: randomUUID(),
      },
      {
        status: 413,
        headers: { 'Cache-Control': 'no-store', 'X-Request-Id': randomUUID() },
      },
    );

  const headers = new Headers();
  for (const name of ['authorization', 'content-type', 'content-length']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  try {
    const base = apiBase.endsWith('/') ? apiBase : `${apiBase}/`;
    const upstream = await fetch(new URL('media/upload', base), {
      method: 'POST',
      headers,
      body: request.body,
      duplex: 'half',
      cache: 'no-store',
    } as RequestInit & { duplex: 'half' });
    const responseHeaders = new Headers({
      'Cache-Control': 'no-store',
      'Content-Type': upstream.headers.get('content-type') ?? 'application/json',
    });
    const requestId = upstream.headers.get('x-request-id');
    if (requestId) responseHeaders.set('X-Request-Id', requestId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: responseHeaders,
    });
  } catch {
    return Response.json(
      {
        error: { code: 'DEPENDENCY_UNAVAILABLE', message: 'The upload service is unavailable.' },
        requestId: randomUUID(),
      },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
