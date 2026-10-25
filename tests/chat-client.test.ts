import assert from 'node:assert/strict';
import test from 'node:test';
import { createChatStore, chatWhatsAppUrl } from '../apps/web/src/lib/chat-store.js';
import { readChatStream, createChatRequest } from '../apps/web/src/lib/chat-stream.js';
import { getProperty, DiscoveryRequestError } from '../apps/web/src/lib/discovery.js';

const expiry = new Date(Date.now() + 1800000).toISOString();
test('listing availability distinguishes a missing home from a temporary dependency failure', async (t) => {
  let status = 404;
  t.mock.method(
    globalThis,
    'fetch',
    async () =>
      new Response(
        JSON.stringify({
          error: {
            message: status === 404 ? 'Resource not found.' : 'A required service is unavailable.',
          },
        }),
        { status, headers: { 'Content-Type': 'application/json' } },
      ),
  );
  await assert.rejects(
    getProperty('11111111-1111-4111-8111-111111111111'),
    (error) => error instanceof DiscoveryRequestError && error.status === 404,
  );
  status = 503;
  await assert.rejects(
    getProperty('11111111-1111-4111-8111-111111111111'),
    (error) => error instanceof DiscoveryRequestError && error.status === 503,
  );
});
test('chat auth refreshes once for the same account without redirecting context-token failures', async () => {
  let current: { accessToken: string; user: { id: string } } | null = {
    accessToken: 'old',
    user: { id: 'a' },
  };
  let refreshes = 0,
    calls = 0;
  const request = createChatRequest({
    baseUrl: 'http://localhost/api/v1',
    getSession: () => current,
    refresh: async () => {
      refreshes++;
      current = { accessToken: 'new', user: { id: 'a' } };
    },
    fetcher: async (_url, init) => {
      calls++;
      assert.equal(
        new Headers(init?.headers).get('Authorization'),
        calls === 1 ? 'Bearer old' : 'Bearer new',
      );
      return new Response('{}', { status: 401 });
    },
  });
  assert.equal(
    (
      await request(
        { message: 'Hello', sessionToken: 'expired-context' },
        new AbortController().signal,
      )
    ).status,
    401,
  );
  assert.equal(calls, 2);
  assert.equal(refreshes, 1);
  assert.equal(current.user.id, 'a');
  current = null;
  calls = 0;
  refreshes = 0;
  const visitor = createChatRequest({
    baseUrl: 'http://localhost/api/v1',
    getSession: () => current,
    refresh: async () => {
      refreshes++;
    },
    fetcher: async () => {
      calls++;
      return new Response('{}', { status: 401 });
    },
  });
  assert.equal((await visitor({ message: 'Hello' }, new AbortController().signal)).status, 401);
  assert.equal(refreshes, 0);
  assert.equal(calls, 1);
  current = { accessToken: 'old', user: { id: 'a' } };
  calls = 0;
  const changed = createChatRequest({
    baseUrl: 'http://localhost/api/v1',
    getSession: () => current,
    refresh: async () => {
      current = { accessToken: 'new', user: { id: 'b' } };
    },
    fetcher: async () => {
      calls++;
      return new Response('{}', { status: 401 });
    },
  });
  await assert.rejects(
    changed({ message: 'Hello' }, new AbortController().signal),
    /account changed/,
  );
  assert.equal(calls, 1);
});
const event = (name: string, data: unknown) => `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`;
const session = (token = 'signed-context') =>
  event('session', { sessionToken: token, contextExpiresAt: expiry });
const answer = (text = 'A recorded answer.') =>
  event('delta', { text }) +
  event('suggestions', { items: ['New search'] }) +
  event('done', { outcome: 'success' });
function response(wire: string, fragment = 7) {
  const bytes = new TextEncoder().encode(wire);
  return new Response(
    new ReadableStream({
      start(controller) {
        for (let i = 0; i < bytes.length; i += fragment)
          controller.enqueue(bytes.slice(i, i + fragment));
        controller.close();
      },
    }),
    { headers: { 'Content-Type': 'text/event-stream' } },
  );
}
function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
    removeItem: (key: string) => {
      values.delete(key);
    },
    values,
  };
}

test('first-party chat starts fresh after transport migration and then restores its own conversation', async () => {
  const cache = storage();
  const legacy = createChatStore({
    storage: () => cache,
    request: async () => response(session() + answer()),
  });
  legacy.setOwner('visitor');
  await legacy.send('Hello');
  const options = {
    transport: 'first-party' as const,
    storage: () => cache,
    request: async () => response(session() + answer()),
  };
  const migrated = createChatStore(options);
  migrated.setOwner('visitor');
  assert.equal(migrated.getSnapshot().sessionToken, undefined);
  assert.equal(migrated.getSnapshot().turns.length, 0);
  await migrated.send('New search');
  const restored = createChatStore(options);
  restored.setOwner('visitor');
  assert.equal(restored.getSnapshot().sessionToken, migrated.getSnapshot().sessionToken);
  assert.equal(restored.getSnapshot().turns.length, 1);
  const signedCache = storage();
  const signedOptions = {
    storage: () => signedCache,
    request: async () => response(session() + answer()),
  };
  const signed = createChatStore(signedOptions);
  signed.setOwner('user-a');
  await signed.send('Hello');
  const signedRestored = createChatStore({ ...signedOptions, transport: 'first-party' });
  signedRestored.setOwner('user-a');
  assert.equal(signedRestored.getSnapshot().sessionToken, signed.getSnapshot().sessionToken);
  assert.equal(signedRestored.getSnapshot().turns.length, 1);
});

test('POST SSE handles split UTF-8, CRLF/CR, heartbeat comments and validated plain text', async () => {
  const events: unknown[] = [];
  const text = '₹3 crore — <script>alert(1)</script>';
  const wire = (': keepalive\n\n' + session() + answer(text)).replaceAll('\n', '\r\n');
  await readChatStream(
    response(wire, 1),
    (value) => events.push(value),
    new AbortController().signal,
  );
  assert.deepEqual(events[1], { event: 'delta', data: { text } });
  assert.equal(events.length, 4);
  await readChatStream(
    response((session() + answer()).replaceAll('\n', '\r')),
    () => {},
    new AbortController().signal,
  );
});

test('SSE rejects malformed/truncated events, wrong content type, failed completion and oversized text', async () => {
  for (const wire of [
    session() + event('delta', { text: 'partial' }),
    session() + event('properties', { items: [{ id: 'private' }] }),
    session() + event('other', { text: 'x' }),
    event('done', { outcome: 'success' }),
    session() +
      event('error', { code: 'CHAT_FAILED', message: 'safe error', retryable: true }) +
      event('done', { outcome: 'success' }),
    session() + event('delta', { text: 'x'.repeat(8001) }),
  ])
    await assert.rejects(readChatStream(response(wire), () => {}, new AbortController().signal));
  await assert.rejects(
    readChatStream(
      new Response('{}', { headers: { 'Content-Type': 'application/json' } }),
      () => {},
      new AbortController().signal,
    ),
  );
  await assert.rejects(
    readChatStream(new Response('{}', { status: 429 }), () => {}, new AbortController().signal),
    /wait a minute/,
  );
});

test('chat history survives reload for the same owner, expires safely and never crosses owners', async () => {
  const cache = storage();
  let now = Date.now();
  const options = {
    storage: () => cache,
    request: async () => response(session() + answer()),
    now: () => now,
  };
  const a = createChatStore(options);
  a.setOwner('user-a');
  await a.send('Find villas');
  const restored = createChatStore(options);
  restored.setOwner('user-a');
  assert.equal(restored.getSnapshot().turns.length, 1);
  assert.equal(restored.getSnapshot().turns[0]!.fromHistory, true);
  now += 1800001;
  const expired = createChatStore(options);
  expired.setOwner('user-a');
  assert.equal(expired.getSnapshot().sessionToken, undefined);
  assert.match(expired.getSnapshot().notice, /expired/);
  restored.setOwner('user-b');
  assert.equal(restored.getSnapshot().turns.length, 0);
  assert.equal(cache.getItem('luxora:chat:user-a'), null);
  const visitor = createChatStore(options);
  visitor.setOwner('visitor');
  assert.equal(visitor.getSnapshot().turns.length, 0);
  assert.equal(cache.getItem('luxora:chat:user-b'), null);
});

test('partial failures preserve input, resend replaces the failed turn, and completion is announced once', async () => {
  const cache = storage();
  let fail = true;
  const store = createChatStore({
    storage: () => cache,
    request: async () =>
      response(session() + (fail ? event('delta', { text: 'Partial' }) : answer('Finished'))),
  });
  store.setOwner('visitor');
  store.setDraft('Find apartments');
  await store.send();
  assert.equal(store.getSnapshot().busy, false);
  assert.equal(store.getSnapshot().draft, 'Find apartments');
  assert.equal(store.getSnapshot().turns[0]!.text, 'Partial');
  assert.equal(store.getSnapshot().turns[0]!.outcome, 'error');
  fail = false;
  await store.retry();
  assert.equal(store.getSnapshot().turns.length, 1);
  assert.equal(store.getSnapshot().turns[0]!.text, 'Finished');
  assert.equal(store.getSnapshot().draft, '');
  assert.match(store.getSnapshot().announcement, /response ready/);
});

test('account changes and reset cancel stale work without publishing late results', async () => {
  const cache = storage();
  let finish: ((value: Response) => void) | undefined;
  const store = createChatStore({
    storage: () => cache,
    request: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  });
  store.setOwner('user-a');
  const pending = store.send('Private search');
  store.setOwner('visitor');
  finish!(response(session() + answer('private answer')));
  await pending;
  assert.deepEqual(store.getSnapshot().turns, []);
  assert.equal(cache.getItem('luxora:chat:user-a'), null);
  assert.equal(store.getSnapshot().sessionToken, undefined);
});

test('client timeout and Stop cancel a stalled body, restore input and release busy state', async () => {
  for (const timeout of [true, false]) {
    const store = createChatStore({
      storage: () => storage(),
      timeoutMs: timeout ? 20 : 10000,
      request: async () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new TextEncoder().encode(session()));
            },
          }),
          { headers: { 'Content-Type': 'text/event-stream' } },
        ),
    });
    store.setOwner('visitor');
    const pending = store.send('Find homes');
    if (!timeout) store.stop();
    await pending;
    assert.equal(store.getSnapshot().busy, false);
    assert.equal(store.getSnapshot().draft, 'Find homes');
    assert.match(store.getSnapshot().turns[0]!.error ?? '', timeout ? /timed out/ : /stopped/);
  }
});

test('invalid cache/storage denial, HTTP conflicts and expired tokens remain recoverable', async () => {
  const cache = storage();
  cache.setItem('luxora:chat:visitor', '{"owner":"user-a"}');
  const store = createChatStore({
    storage: () => cache,
    request: async () => new Response('{}', { status: 401 }),
  });
  store.setOwner('visitor');
  assert.equal(store.getSnapshot().turns.length, 0);
  await store.send('Hi');
  assert.equal(store.getSnapshot().sessionToken, undefined);
  assert.match(store.getSnapshot().notice, /expired/);
  const denied = createChatStore({
    storage: () => {
      throw new Error('storage denied');
    },
    request: async () => response(session() + answer()),
  });
  denied.setOwner('visitor');
  await denied.send('Hello');
  assert.equal(denied.getSnapshot().turns[0]!.outcome, 'complete');
  const conflict = createChatStore({
    storage: () => storage(),
    request: async () => new Response('{}', { status: 409 }),
  });
  conflict.setOwner('visitor');
  await conflict.send('Hello');
  assert.match(conflict.getSnapshot().turns[0]!.error ?? '', /Another response/);
});

test('composer limits prevent requests and WhatsApp uses a validated phone and canonical detail URL', async () => {
  let calls = 0;
  const store = createChatStore({
    storage: () => storage(),
    request: async () => {
      calls++;
      return response(session() + answer());
    },
  });
  store.setOwner('visitor');
  await store.send('x'.repeat(501));
  await store.send(' ');
  assert.equal(calls, 0);
  const url = chatWhatsAppUrl(
    '+91 (987) 654-3210',
    { id: '11111111-1111-4111-8111-111111111111', title: 'A home & garden' },
    'https://example.test',
  );
  assert.match(url ?? '', /^https:\/\/wa.me\/919876543210\?text=/);
  assert.match(decodeURIComponent(url ?? ''), /https:\/\/example.test\/property\//);
  assert.equal(chatWhatsAppUrl('bad', { id: 'x', title: 'x' }, 'https://example.test'), null);
});
