import assert from 'node:assert/strict';
import test from 'node:test';
import { createAuthClient } from '../apps/web/src/lib/auth-client.js';

const user = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Ada',
  email: 'ada@example.com',
  role: 'individual',
};
const data = (token: string) => ({
  accessToken: token,
  expiresAt: new Date(Date.now() + 60000).toISOString(),
  user,
});
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify({ data }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
test('sign-in reminder is prepared before subscribers observe each login or OAuth exchange', async () => {
  let prepared = false;
  let observed = 0;
  const fetcher: typeof fetch = async (url) =>
    String(url).endsWith('/csrf') ? json({ csrfToken: 'csrf' }) : json(data('access'));
  const client = createAuthClient({
    baseUrl: 'http://local/api/v1',
    fetcher,
    onSignIn: () => {
      prepared = true;
    },
  });
  client.subscribe(() => {
    assert.equal(prepared, true);
    observed++;
  });
  await client.signIn('login', {});
  prepared = false;
  await client.exchange('code');
  assert.equal(observed, 2);
});
test('simultaneous 401 responses share one refresh and each request retries once', async () => {
  let refreshes = 0;
  let protectedCalls = 0;
  const fetcher: typeof fetch = async (url, init) => {
    const path = String(url);
    if (path.endsWith('/csrf')) return json({ csrfToken: 'csrf' });
    if (path.endsWith('/login')) return json(data('old'));
    if (path.endsWith('/refresh-token')) {
      refreshes++;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return json(data('new'));
    }
    protectedCalls++;
    return new Headers(init?.headers).get('Authorization') === 'Bearer new'
      ? json({ ok: true })
      : json({}, 401);
  };
  const client = createAuthClient({ baseUrl: 'http://local/api/v1', fetcher });
  await client.signIn('login', {});
  const results = await Promise.all([
    client.request('/resource'),
    client.request('/resource'),
    client.request('/resource'),
  ]);
  assert.ok(results.every((result) => result.ok));
  assert.equal(refreshes, 1);
  assert.equal(protectedCalls, 6);
});
test('refresh failure clears memory and redirects; failed server logout preserves retryable session', async () => {
  let redirects = 0;
  let mode = 'logout';
  const fetcher: typeof fetch = async (url) => {
    if (String(url).endsWith('/csrf')) return json({ csrfToken: 'csrf' });
    if (String(url).endsWith('/login')) return json(data('old'));
    return json({}, mode === 'logout' ? 503 : 401);
  };
  const client = createAuthClient({
    baseUrl: 'http://local/api/v1',
    fetcher,
    onUnauthorized: () => redirects++,
  });
  await client.signIn('login', {});
  await assert.rejects(client.logout());
  assert.ok(client.getSnapshot());
  mode = 'refresh';
  await assert.rejects(client.request('/resource'));
  assert.equal(client.getSnapshot(), null);
  assert.equal(redirects, 1);
  await assert.rejects(client.request('/resource'));
  assert.equal(redirects, 1, 'Late 401s do not trigger another redirect or session recovery loop');
});
test('a saved profile name updates the in-memory account display without changing identity', async () => {
  const fetcher: typeof fetch = async (url) => {
    if (String(url).endsWith('/csrf')) return json({ csrfToken: 'csrf' });
    return json(data('access'));
  };
  const client = createAuthClient({ baseUrl: 'http://local/api/v1', fetcher });
  await client.signIn('login', {});
  let notifications = 0;
  client.subscribe(() => notifications++);
  client.updateName('Ada Lovelace');
  assert.equal(client.getSnapshot()?.user.name, 'Ada Lovelace');
  assert.equal(client.getSnapshot()?.user.id, user.id);
  assert.equal(client.getSnapshot()?.accessToken, 'access');
  assert.equal(notifications, 1);
});
