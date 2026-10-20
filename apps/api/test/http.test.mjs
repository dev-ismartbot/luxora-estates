import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Body, Controller, Delete, Get, HttpCode, Module, Post, Req } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ApiErrorResponseSchema, HealthResponseSchema, z } from '@luxora/contracts';
import { configureApplication } from '../dist/application.js';
import { ApiConfig, ApiConfigModule, parseApiEnvironment } from '../dist/config/config.module.js';
import { DatabaseModule } from '../dist/db/database.module.js';
import { HttpFoundationModule } from '../dist/http/http.module.js';
import { RateLimiter } from '../dist/http/rate-limiter.js';
import { Serialize } from '../dist/http/response.interceptor.js';
import { ZodValidationPipe } from '../dist/http/validation.pipe.js';
import {
  AccessTokenVerifier,
  OptionalAuthentication,
  OwnerOf,
  OwnershipLookup,
  Public,
  Roles,
} from '../dist/security/authorization.js';

const ownId = '11111111-1111-4111-8111-111111111111';
const resourceId = '22222222-2222-4222-8222-222222222222';
const otherUserId = '33333333-3333-4333-8333-333333333333';
const secret = 'sensitive-password-cookie-token-database-url';
const nameSchema = z.object({ name: z.string() });
const roles = { member: 'individual', builder: 'builder', admin: 'admin', intruder: 'individual' };

class ProbeController {
  echo(body) {
    return {
      name: body.name,
      passwordHash: secret,
      refreshToken: secret,
      nestedPrivate: { secret },
    };
  }
  private(request) {
    return { name: request.principal.role };
  }
  builder() {
    return { name: 'builder' };
  }
  owned() {
    return { name: 'owned' };
  }
  optional(request) {
    return { name: request.principal?.role ?? 'visitor' };
  }
  crash() {
    throw new Error(secret);
  }
  invalidOutput() {
    return { passwordHash: secret };
  }
  noSerializer() {
    return { secret };
  }
  remove() {
    return { secret };
  }
}
Controller('probe')(ProbeController);
function decorate(method, ...decorators) {
  const descriptor = Object.getOwnPropertyDescriptor(ProbeController.prototype, method);
  for (const decorator of decorators) decorator(ProbeController.prototype, method, descriptor);
}
decorate('echo', Post('echo'), Public(), Serialize(nameSchema));
Body(new ZodValidationPipe(z.strictObject({ name: z.string().min(2) })))(
  ProbeController.prototype,
  'echo',
  0,
);
decorate('private', Get('private'), Serialize(nameSchema));
Req()(ProbeController.prototype, 'private', 0);
// A public marker must never defeat explicit role/owner restrictions.
decorate('builder', Get('builder'), Public(), Roles('builder'), Serialize(nameSchema));
decorate('owned', Get('owned/:id'), Public(), OwnerOf('probe'), Serialize(nameSchema));
decorate('optional', Get('optional'), OptionalAuthentication(), Serialize(nameSchema));
Req()(ProbeController.prototype, 'optional', 0);
decorate('crash', Get('crash'), Public(), Serialize(nameSchema));
decorate('invalidOutput', Get('invalid-output'), Public(), Serialize(nameSchema));
decorate('noSerializer', Get('no-serializer'), Public());
decorate('remove', Delete('remove'), HttpCode(204), Public());

async function start(t, { config = {}, adapters = true } = {}) {
  const logs = [];
  class TestModule {}
  Module({
    imports: [
      ApiConfigModule.register({ APP_ENV: 'local', NODE_ENV: 'test', ...config }),
      DatabaseModule,
      HttpFoundationModule.register({
        logSink: (entry) => logs.push(entry),
        ...(adapters
          ? {
              tokenVerifier: {
                provide: AccessTokenVerifier,
                useValue: {
                  verify: async (token) =>
                    roles[token]
                      ? { id: token === 'intruder' ? otherUserId : ownId, role: roles[token] }
                      : null,
                },
              },
              ownershipLookup: {
                provide: OwnershipLookup,
                useValue: {
                  findOwnerId: async (resource, id) =>
                    resource === 'probe' && id === resourceId ? ownId : null,
                },
              },
            }
          : {}),
      }),
    ],
    controllers: [ProbeController],
  })(TestModule);
  const app = await NestFactory.create(TestModule, { logger: false, bodyParser: false });
  t.after(() => app.close());
  configureApplication(app);
  await app.listen(0, '127.0.0.1');
  const base = `http://127.0.0.1:${app.getHttpServer().address().port}/api/v1`;
  const request = (path, options = {}) => fetch(`${base}${path}`, options);
  return { request, logs };
}

async function errorBody(response, status, code) {
  assert.equal(response.status, status);
  const body = ApiErrorResponseSchema.parse(await response.json());
  assert.equal(body.error.code, code);
  assert.equal(body.requestId, response.headers.get('x-request-id'));
  assert.ok(!JSON.stringify(body).includes(secret));
  return body;
}

test('HTTP liveness, dependency readiness, exact credentialed CORS and nonsecret 404', async (t) => {
  const { request, logs } = await start(t);
  const health = await request('/health', {
    headers: { Origin: 'http://localhost:3000', 'X-Request-Id': secret },
  });
  assert.equal(health.status, 200);
  HealthResponseSchema.parse(await health.json());
  assert.ok(z.uuid().safeParse(health.headers.get('x-request-id')).success);
  assert.equal(health.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  assert.equal(health.headers.get('access-control-allow-credentials'), 'true');
  assert.equal(health.headers.get('x-powered-by'), null);
  assert.equal(health.headers.get('cache-control'), 'no-store');
  await errorBody(await request('/health/ready'), 503, 'DEPENDENCY_UNAVAILABLE');
  await errorBody(await request(`/missing/${secret}?token=${secret}`), 404, 'NOT_FOUND');
  for (const origin of [
    'https://evil.example',
    'null',
    'http://localhost:3000.evil.example',
    'http://localhost:3000/',
  ]) {
    const denied = await request('/health', { headers: { Origin: origin } });
    assert.equal(denied.headers.get('access-control-allow-origin'), null);
    await errorBody(denied, 403, 'ORIGIN_FORBIDDEN');
  }
  const preflight = await request('/health', {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:3000',
      'Access-Control-Request-Method': 'POST',
      'Access-Control-Request-Headers': 'authorization,x-csrf-token',
    },
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-headers'), /X-CSRF-Token/);
  assert.ok(!JSON.stringify(logs).includes(secret));
  for (const entry of logs)
    assert.ok(
      Object.keys(entry).every((key) =>
        ['event', 'requestId', 'method', 'status', 'durationMs'].includes(key),
      ),
    );
});

test('strict input rejects unknown mutations, output strips private fields, errors never reflect input', async (t) => {
  const { request, logs } = await start(t);
  const send = (body) =>
    request('/probe/echo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: secret, Authorization: secret },
      body,
    });
  const saved = await send(JSON.stringify({ name: 'Ada' }));
  assert.equal(saved.status, 201);
  assert.deepEqual(await saved.json(), { data: { name: 'Ada' } });
  await errorBody(
    await send(JSON.stringify({ name: 'Ada', role: 'admin', secret })),
    400,
    'VALIDATION_FAILED',
  );
  const invalid = await errorBody(
    await send(JSON.stringify({ name: { secret } })),
    400,
    'VALIDATION_FAILED',
  );
  assert.deepEqual(invalid.error.fields, { name: ['Invalid value.'] });
  await errorBody(await send(`{"name":"${secret}"`), 400, 'BAD_REQUEST');
  for (const path of ['crash', 'invalid-output', 'no-serializer']) {
    await errorBody(await request(`/probe/${path}`), 500, 'INTERNAL_ERROR');
  }
  const deleted = await request('/probe/remove', { method: 'DELETE' });
  assert.equal(deleted.status, 204);
  assert.equal(await deleted.text(), '');
  assert.ok(!JSON.stringify(logs).includes(secret));
});

test('protected by default, bearer verification, roles and owner boundaries resist caller identity', async (t) => {
  const { request } = await start(t);
  const as = (token) => ({ headers: { Authorization: `Bearer ${token}` } });
  await errorBody(
    await request('/probe/private', { headers: { 'X-User-Id': ownId, 'X-User-Role': 'admin' } }),
    401,
    'UNAUTHENTICATED',
  );
  for (const token of ['invalid', 'member,admin', 'member admin'])
    await errorBody(await request('/probe/private', as(token)), 401, 'UNAUTHENTICATED');
  assert.equal((await request('/probe/private', as('member'))).status, 200);
  await errorBody(await request('/probe/builder'), 401, 'UNAUTHENTICATED');
  await errorBody(await request('/probe/builder', as('member')), 403, 'FORBIDDEN');
  assert.equal((await request('/probe/builder', as('builder'))).status, 200);
  assert.equal((await request(`/probe/owned/${resourceId}`, as('member'))).status, 200);
  await errorBody(await request(`/probe/owned/${resourceId}`, as('intruder')), 404, 'NOT_FOUND');
  await errorBody(await request(`/probe/owned/${ownId}`, as('member')), 404, 'NOT_FOUND');
  await errorBody(await request(`/probe/owned/${ownId}`, as('admin')), 404, 'NOT_FOUND');
  await errorBody(await request('/probe/owned/not-a-uuid', as('member')), 404, 'NOT_FOUND');
  assert.deepEqual(await (await request('/probe/optional')).json(), { data: { name: 'visitor' } });
  await errorBody(await request('/probe/optional', as('invalid')), 401, 'UNAUTHENTICATED');
});

test('production defaults deny all bearer identities until the auth adapter is supplied', async (t) => {
  const { request } = await start(t, { adapters: false });
  await errorBody(
    await request('/probe/private', { headers: { Authorization: 'Bearer admin' } }),
    401,
    'UNAUTHENTICATED',
  );
});

test('body limits and compressed JSON fail with safe 413/415 responses', async (t) => {
  const { request } = await start(t, { config: { REQUEST_BODY_LIMIT_BYTES: 64 } });
  await errorBody(
    await request('/probe/echo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: secret.repeat(5) }),
    }),
    413,
    'PAYLOAD_TOO_LARGE',
  );
  await errorBody(
    await request('/probe/echo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' },
      body: 'compressed',
    }),
    415,
    'UNSUPPORTED_MEDIA_TYPE',
  );
});

test('IP rate limit cannot be bypassed by forwarded headers; liveness remains available', async (t) => {
  const { request } = await start(t, { config: { RATE_LIMIT_MAX_REQUESTS: 2 } });
  assert.equal(
    (await request('/probe/optional', { headers: { 'X-Forwarded-For': '192.0.2.1' } })).status,
    200,
  );
  assert.equal(
    (await request('/probe/optional', { headers: { 'X-Forwarded-For': '192.0.2.2' } })).status,
    200,
  );
  const throttled = await request('/probe/optional', {
    headers: { 'X-Forwarded-For': '192.0.2.3' },
  });
  assert.ok(Number(throttled.headers.get('retry-after')) > 0);
  await errorBody(throttled, 429, 'RATE_LIMITED');
  assert.equal((await request('/health')).status, 200);
});

test('rate store bounds active keys, preserves blocked counters and recovers after expiry', () => {
  const limiter = new RateLimiter(
    new ApiConfig(
      parseApiEnvironment({
        RATE_LIMIT_MAX_KEYS: 1,
        RATE_LIMIT_MAX_REQUESTS: 1,
        RATE_LIMIT_WINDOW_MS: 1000,
      }),
    ),
  );
  const now = Date.now();
  assert.equal(limiter.consume('a', now).allowed, true);
  assert.equal(limiter.consume('b', now).capacityExceeded, true);
  assert.equal(limiter.consume('a', now).allowed, false);
  assert.equal(limiter.consume('b', now + 1001).allowed, true);
});

test('local config rejects hosted database targets and malformed limits without reflecting secrets', () => {
  assert.throws(
    () =>
      parseApiEnvironment({
        DATABASE_URL: `postgresql://user:${secret}@example.com/luxora_estates_local`,
      }),
    (error) => !error.message.includes(secret),
  );
  assert.throws(() =>
    parseApiEnvironment({ DATABASE_URL: 'postgresql://localhost/wrong_database' }),
  );
  assert.throws(() =>
    parseApiEnvironment({
      DATABASE_URL: 'postgresql://localhost/luxora_estates_local?host=example.com',
    }),
  );
  for (const key of [
    'REQUEST_BODY_LIMIT_BYTES',
    'RATE_LIMIT_WINDOW_MS',
    'RATE_LIMIT_MAX_REQUESTS',
    'RATE_LIMIT_MAX_KEYS',
    'DB_POOL_MAX',
    'DB_CONNECT_TIMEOUT_MS',
    'DB_STATEMENT_TIMEOUT_MS',
  ]) {
    assert.throws(() => parseApiEnvironment({ [key]: 0 }));
  }
});
