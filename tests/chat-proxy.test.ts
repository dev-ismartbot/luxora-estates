import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatProxy } from '../apps/web/src/lib/chat-proxy.js';
import { createChatRequest } from '../apps/web/src/lib/chat-stream.js';

const website = 'https://website.example';
const api = 'https://api.example/api/v1';
const visitor = `__Host-luxora_chat_visitor=${'a'.repeat(43)}`;
function request(headers: HeadersInit = {}, body: BodyInit = '{"message":"hello"}') {
  return new Request(`${website}/api/chat`, {
    method: 'POST',
    headers: { Origin: website, 'Content-Type': 'application/json', ...headers },
    body,
  });
}

test('chat proxy preserves incremental SSE and only host-bound visitor cookies and required request headers', async () => {
  let controller!: ReadableStreamDefaultController<Uint8Array>;
  const upstreamBody = new ReadableStream<Uint8Array>({
    start(value) {
      controller = value;
    },
  });
  const proxy = createChatProxy({
    baseUrl: api,
    fetcher: async (url, init) => {
      assert.equal(url, `${api}/rag/recommend`);
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('Origin'), website);
      assert.equal(headers.get('Cookie'), visitor);
      assert.equal(headers.get('Authorization'), 'Bearer fixture-access');
      assert.equal(headers.get('x-forwarded-for'), null);
      assert.equal(init?.redirect, 'manual');
      assert.deepEqual(JSON.parse(new TextDecoder().decode(init?.body as Uint8Array)), {
        message: 'hello',
      });
      const responseHeaders = new Headers({
        'Content-Type': 'text/event-stream',
        'X-Request-Id': 'fixture-id',
      });
      responseHeaders.append('Set-Cookie', `${visitor}; Path=/; HttpOnly; Secure; SameSite=Lax`);
      responseHeaders.append('Set-Cookie', 'unrelated=value; Path=/');
      responseHeaders.append('Set-Cookie', `${visitor}; Domain=api.example; Path=/`);
      return new Response(upstreamBody, { headers: responseHeaders });
    },
  });
  const response = await proxy(
    request({
      Cookie: `refresh=private; ${visitor}`,
      Authorization: 'Bearer fixture-access',
      'x-forwarded-for': 'spoofed',
    }),
  );
  assert.equal(response.headers.get('x-request-id'), 'fixture-id');
  assert.match(response.headers.get('cache-control')!, /no-store/);
  assert.deepEqual(response.headers.getSetCookie(), [
    `${visitor}; Path=/; HttpOnly; Secure; SameSite=Lax`,
  ]);
  const reader = response.body!.getReader();
  controller.enqueue(new TextEncoder().encode('event: session\n\n'));
  assert.equal(new TextDecoder().decode((await reader.read()).value), 'event: session\n\n');
  controller.enqueue(new TextEncoder().encode('event: done\n\n'));
  controller.close();
  assert.equal(new TextDecoder().decode((await reader.read()).value), 'event: done\n\n');
  assert.equal((await reader.read()).done, true);
});

test('chat proxy blocks foreign origins, unsupported media and oversized bodies before contacting the API', async () => {
  let calls = 0;
  const proxy = createChatProxy({
    baseUrl: api,
    fetcher: async () => {
      calls++;
      return new Response();
    },
  });
  assert.equal((await proxy(request({ Origin: 'https://foreign.example' }))).status, 403);
  assert.equal((await proxy(request({ 'Content-Type': 'text/plain' }))).status, 415);
  assert.equal((await proxy(request({ 'Content-Length': '999999' }))).status, 413);
  assert.equal((await proxy(request({}, 'x'.repeat(17000)))).status, 413);
  assert.equal(calls, 0);
});

test('chat proxy preserves unauthorized and rate-limit responses without resetting conversation ownership', async () => {
  for (const status of [401, 409, 429, 503]) {
    const proxy = createChatProxy({
      baseUrl: api,
      fetcher: async () =>
        new Response('{"error":{"code":"FIXTURE"}}', {
          status,
          headers: { 'Content-Type': 'application/json', 'Retry-After': '60' },
        }),
    });
    const response = await proxy(request());
    assert.equal(response.status, status);
    assert.equal(response.headers.get('retry-after'), '60');
    assert.deepEqual(await response.json(), { error: { code: 'FIXTURE' } });
  }
});

test('chat proxy propagates request abort and downstream body cancellation and hides upstream failure details', async () => {
  const abort = new AbortController();
  let upstreamSignal!: AbortSignal;
  let cancelled = false;
  const proxy = createChatProxy({
    baseUrl: api,
    fetcher: async (_url, init) => {
      upstreamSignal = init!.signal!;
      return new Response(
        new ReadableStream({
          cancel() {
            cancelled = true;
          },
        }),
      );
    },
  });
  const input = new Request(request(), { signal: abort.signal });
  const response = await proxy(input);
  abort.abort();
  assert.equal(upstreamSignal.aborted, true);
  await response.body!.cancel();
  assert.equal(cancelled, true);
  const failed = createChatProxy({
    baseUrl: api,
    fetcher: async () => {
      throw new Error('private-upstream-detail');
    },
  });
  const error = await failed(request());
  assert.equal(error.status, 503);
  assert.ok(!(await error.text()).includes('private-upstream-detail'));
});

test('guest chat client uses the website endpoint with cookies on every turn', async () => {
  const urls: string[] = [];
  const send = createChatRequest({
    baseUrl: api,
    endpoint: '/api/chat',
    getSession: () => null,
    refresh: async () => {
      throw new Error('Guest must not refresh auth');
    },
    fetcher: async (url, init) => {
      urls.push(String(url));
      assert.equal(init?.credentials, 'include');
      assert.equal(new Headers(init?.headers).get('authorization'), null);
      return new Response('fixture');
    },
  });
  await send({ message: 'Find properties' }, new AbortController().signal);
  await send(
    { message: 'Show the first property', sessionToken: 'fixture-conversation' },
    new AbortController().signal,
  );
  assert.deepEqual(urls, ['/api/chat', '/api/chat']);
});
