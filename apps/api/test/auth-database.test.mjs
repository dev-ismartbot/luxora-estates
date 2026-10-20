import test from 'node:test';
import { Buffer } from 'node:buffer';
import { TextEncoder } from 'node:util';
import { URLSearchParams } from 'node:url';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { SignJWT } from 'jose';
import { startAuthFixture } from './auth-fixture.mjs';
import { authFlows, refreshSessions, users } from '../dist/db/schema.js';

function browser(base) {
  const jar = new Map();
  let csrf;
  async function request(
    path,
    { body, token, cookies, origin = 'http://localhost:3000', csrfToken = csrf, ...init } = {},
  ) {
    const headers = {
      ...(origin ? { Origin: origin } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      Cookie: cookies ?? [...jar].map(([key, value]) => `${key}=${value}`).join('; '),
    };
    const response = await fetch(`${base}${path}`, {
      ...init,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      redirect: 'manual',
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const [key, value] = pair.split('=');
      if (value) jar.set(key, value);
      else jar.delete(key);
    }
    return response;
  }
  return {
    jar,
    request,
    async csrf() {
      const response = await request('/auth/csrf');
      assert.equal(response.status, 200);
      csrf = (await response.json()).data.csrfToken;
    },
    post: (path, body = {}, extra = {}) => request(path, { method: 'POST', body, ...extra }),
  };
}
const registration = (suffix = randomUUID()) => ({
  name: `User ${suffix}`,
  email: `${suffix}@example.com`,
  password: 'StrongPass9',
  role: 'individual',
});

test('real DB/HTTP registration, login, CSRF, duplicates, rotation/reuse, expiry and logout', async (t) => {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const a = browser(fixture.base);
  await a.csrf();
  const input = registration();
  assert.equal((await a.post('/auth/register', { ...input, role: 'admin' })).status, 400);
  assert.equal((await a.post('/auth/register', { ...input, propertyLimit: 999 })).status, 400);
  assert.equal(
    (await a.post('/auth/register', input, { origin: undefined, csrfToken: '' })).status,
    403,
  );
  const created = await a.post('/auth/register', {
    ...input,
    email: ` ${input.email.toUpperCase()} `,
  });
  assert.equal(created.status, 201);
  const initial = (await created.json()).data;
  assert.deepEqual(Object.keys(initial).sort(), ['accessToken', 'expiresAt', 'user']);
  assert.equal(initial.user.email, input.email);
  const cookie = created.headers
    .getSetCookie()
    .find((value) => value.startsWith('luxora_refresh='));
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  const [stored] = await fixture.db.select().from(users).where(eq(users.id, initial.user.id));
  assert.match(stored.passwordHash, /^scrypt\$/);
  assert.ok(!stored.passwordHash.includes(input.password));
  const duplicateEmail = await a.post('/auth/register', { ...registration(), email: input.email });
  assert.equal(duplicateEmail.status, 409);
  assert.equal(
    (await duplicateEmail.json()).error.message,
    'An account with this email already exists. Sign in or use another email.',
  );
  const b = browser(fixture.base);
  await b.csrf();
  const duplicateName = await b.post('/auth/register', { ...registration(), name: input.name });
  assert.equal(duplicateName.status, 201);
  assert.equal((await duplicateName.json()).data.user.name, input.name);
  const oldCookie = [...a.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  assert.equal((await a.request('/auth/session', { token: initial.accessToken })).status, 200);
  const rotated = await a.post('/auth/refresh-token');
  assert.equal(rotated.status, 200);
  const fresh = (await rotated.json()).data;
  assert.notEqual(fresh.accessToken, initial.accessToken);
  assert.equal((await a.request('/auth/session', { token: initial.accessToken })).status, 401);
  assert.equal((await a.post('/auth/refresh-token', {}, { cookies: oldCookie })).status, 401);
  assert.equal(
    (await a.request('/auth/session', { token: fresh.accessToken })).status,
    401,
    'Reuse revocation commits',
  );
  const wrong = await a.post('/auth/login', { email: input.email, password: 'wrong' });
  const missing = await a.post('/auth/login', { email: 'missing@example.com', password: 'wrong' });
  assert.equal(wrong.status, 401);
  assert.deepEqual((await wrong.json()).error, (await missing.json()).error);
  const signedIn = await a.post('/auth/login', { email: input.email, password: input.password });
  assert.equal(signedIn.status, 200);
  const live = (await signedIn.json()).data;
  const jwt = JSON.parse(Buffer.from(live.accessToken.split('.')[1], 'base64url').toString());
  const expired = await new SignJWT({ sid: jwt.sid })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(live.user.id)
    .setIssuer('luxora-api')
    .setAudience('luxora-web')
    .setIssuedAt(Math.floor(Date.now() / 1000) - 100)
    .setExpirationTime(Math.floor(Date.now() / 1000) - 1)
    .sign(new TextEncoder().encode(fixture.settings.JWT_SECRET));
  assert.equal((await a.request('/auth/session', { token: expired })).status, 401);
  assert.equal((await a.post('/auth/logout', {}, { csrfToken: 'wrong' })).status, 403);
  assert.equal((await a.post('/auth/logout')).status, 204);
  assert.equal((await a.request('/auth/session', { token: live.accessToken })).status, 401);
  assert.equal(a.jar.has('luxora_refresh'), false);
  assert.ok(!JSON.stringify(fixture.logs).includes(input.password));
  assert.ok(!JSON.stringify(fixture.logs).includes(live.accessToken));
});

test('concurrent refresh replay revokes replacements; deleted users cannot authenticate', async (t) => {
  const f = await startAuthFixture();
  t.after(f.close);
  const a = browser(f.base);
  await a.csrf();
  const input = registration();
  const response = await a.post('/auth/register', input);
  const session = (await response.json()).data;
  const cookies = [...a.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const results = await Promise.all([
    a.post('/auth/refresh-token', {}, { cookies }),
    a.post('/auth/refresh-token', {}, { cookies }),
  ]);
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 401]);
  const replacement = (await results.find((r) => r.status === 200).json()).data;
  assert.equal((await a.request('/auth/session', { token: replacement.accessToken })).status, 401);
  await f.db.update(users).set({ deletedAt: new Date() }).where(eq(users.id, session.user.id));
  assert.equal(
    (await a.post('/auth/login', { email: input.email, password: input.password })).status,
    401,
  );
  assert.equal(
    (await f.db.select().from(refreshSessions)).every((row) => row.revokedAt !== null),
    true,
  );
});

test('mock-only OAuth is browser-bound, preserves role, rejects callback/state replay, and exchanges once', async (t) => {
  const f = await startAuthFixture();
  t.after(f.close);
  const a = browser(f.base);
  await a.csrf();
  const input = { ...registration(), email: f.identity.email, role: 'builder' };
  const created = await a.post('/auth/register', input);
  const user = (await created.json()).data.user;
  const started = await a.request('/auth/google?role=individual');
  assert.equal(started.status, 302);
  const state = new URL(started.headers.get('location')).searchParams.get('state');
  const attacker = browser(f.base);
  const foreign = await attacker.request(`/auth/google/callback?state=${state}&code=valid`, {
    origin: undefined,
  });
  assert.match(foreign.headers.get('location'), /error=oauth_failed/);
  const callback = await a.request(
    `/auth/google/callback?state=${state}&code=valid&iss=${encodeURIComponent('https://accounts.google.com')}`,
    {
      origin: undefined,
    },
  );
  const destination = new URL(callback.headers.get('location'));
  assert.equal(destination.search, '');
  const code = new URLSearchParams(destination.hash.slice(1)).get('code');
  assert.ok(code);
  const replay = await a.request(`/auth/google/callback?state=${state}&code=valid`, {
    origin: undefined,
  });
  assert.match(replay.headers.get('location'), /error=oauth_failed/);
  const exchanged = await a.post('/auth/oauth/exchange', { code });
  assert.equal(exchanged.status, 200);
  const signed = (await exchanged.json()).data;
  assert.equal(signed.user.id, user.id);
  assert.equal(signed.user.role, 'builder');
  assert.equal((await a.post('/auth/oauth/exchange', { code })).status, 401);
  const bad = await a.request('/auth/linkedin/callback?code=bad');
  assert.match(bad.headers.get('location'), /error=oauth_failed/);
  const rows = await f.db.select().from(authFlows);
  assert.ok(rows.every((row) => row.tokenHash !== state && row.tokenHash !== code));
  assert.ok(!JSON.stringify(f.logs).includes(code));
});
