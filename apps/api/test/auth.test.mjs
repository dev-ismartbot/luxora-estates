import { Buffer } from 'node:buffer';
import 'reflect-metadata';
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { generateKeyPair, SignJWT } from 'jose';
import { RegisterSchema } from '@luxora/contracts';
import { hashPassword, verifyPassword } from '../dist/auth/crypto.js';
import { verifyIdentityToken } from '../dist/auth/oauth-client.js';
import { AuthCookies } from '../dist/auth/cookies.js';
import { ApiConfig, parseApiEnvironment } from '../dist/config/config.module.js';

test('scrypt hashes are salted and invalid, missing or malformed passwords fail safely', async () => {
  const first = await hashPassword('StrongPass9');
  assert.notEqual(first, await hashPassword('StrongPass9'));
  assert.equal(await verifyPassword('StrongPass9', first), true);
  assert.equal(await verifyPassword('wrong', first), false);
  assert.equal(await verifyPassword('StrongPass9', null), false);
  assert.equal(await verifyPassword('StrongPass9', 'scrypt$999999999$8$1$bad$bad'), false);
});
test('registration normalizes email and rejects role/allowance injection and weak passwords', () => {
  const input = {
    name: 'Ada User',
    email: ' ADA@EXAMPLE.COM ',
    password: 'StrongPass9',
    role: 'individual',
  };
  assert.equal(RegisterSchema.parse(input).email, 'ada@example.com');
  for (const value of [
    { ...input, role: 'admin' },
    { ...input, propertyLimit: 100 },
    { ...input, password: 'weak' },
  ])
    assert.equal(RegisterSchema.safeParse(value).success, false);
});
test('OIDC verifies signature, issuer, audience, expiry, nonce and authorized party', async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const { publicKey: otherKey } = await generateKeyPair('RS256');
  const sign = (claims = {}) =>
    new SignJWT({ nonce: 'nonce', ...claims })
      .setProtectedHeader({ alg: 'RS256' })
      .setIssuer('https://accounts.google.com')
      .setAudience('client')
      .setSubject('subject')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(privateKey);
  const token = await sign();
  assert.equal(
    (await verifyIdentityToken(token, publicKey, 'google', 'client', 'nonce')).sub,
    'subject',
  );
  await assert.rejects(verifyIdentityToken(token, otherKey, 'google', 'client', 'nonce'));
  await assert.rejects(verifyIdentityToken(token, publicKey, 'google', 'other-client', 'nonce'));
  await assert.rejects(verifyIdentityToken(token, publicKey, 'linkedin', 'client', 'nonce'));
  await assert.rejects(verifyIdentityToken(token, publicKey, 'google', 'client', 'wrong'));
  await assert.rejects(
    verifyIdentityToken(await sign({ azp: 'other' }), publicKey, 'google', 'client', 'nonce'),
  );
  const expired = await new SignJWT({ nonce: 'nonce' })
    .setProtectedHeader({ alg: 'RS256' })
    .setIssuer('https://accounts.google.com')
    .setAudience('client')
    .setSubject('subject')
    .setIssuedAt(Math.floor(Date.now() / 1000) - 300)
    .setExpirationTime(Math.floor(Date.now() / 1000) - 1)
    .sign(privateKey);
  await assert.rejects(verifyIdentityToken(expired, publicKey, 'google', 'client', 'nonce'));
});
test('hosted cookies require explicit policy and use Secure, HttpOnly, host-only attributes', () => {
  const settings = {
    AUTH_ENABLED: true,
    JWT_SECRET: randomBytes(48).toString('base64url'),
    APP_ENV: 'prod',
    NODE_ENV: 'production',
    FRONTEND_URL: 'https://frontend.example',
    MEDIA_STORAGE_DRIVER: 'supabase',
    SUPABASE_URL: 'https://project.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-only-server-key',
    SUPABASE_MEDIA_BUCKET: 'test-media',
  };
  assert.equal(
    (() => {
      try {
        parseApiEnvironment(settings);
        return true;
      } catch {
        return false;
      }
    })(),
    false,
  );
  const cookies = new AuthCookies(
    new ApiConfig(parseApiEnvironment({ ...settings, AUTH_COOKIE_SAME_SITE: 'none' })),
  );
  let value;
  cookies.set(
    {
      getHeader: () => undefined,
      setHeader: (_key, header) => {
        value = header;
      },
    },
    'refresh',
    randomBytes(32).toString('base64url'),
    new Date(Date.now() + 60000),
  );
  assert.match(value[0], /^__Host-luxora_refresh=/);
  assert.match(value[0], /HttpOnly/);
  assert.match(value[0], /Secure/);
  assert.match(value[0], /SameSite=None/);
  assert.ok(!value[0].includes('Domain='));
});

test('TOTP matches RFC 6238 vectors and protects encrypted per-user secrets', async () => {
  const { base32, totp, verifyTotp, encryptMfa, decryptMfa } = await import('../dist/auth/totp.js');
  const { randomBytes } = await import('node:crypto');
  const secret = base32(Buffer.from('12345678901234567890'));
  for (const [time, expected] of [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ])
    assert.equal(totp(secret, Math.floor(time / 30), 8), expected);
  const step = 100;
  const code = totp(secret, step);
  assert.equal(verifyTotp(secret, code, null, step * 30000), step);
  assert.equal(verifyTotp(secret, code, step, step * 30000), null);
  assert.equal(verifyTotp(secret, 'abc123', null, step * 30000), null);
  const key = randomBytes(32).toString('base64url');
  const encrypted = encryptMfa(secret, key, 'user-a');
  assert.ok(!encrypted.includes(secret));
  assert.equal(decryptMfa(encrypted, key, 'user-a'), secret);
  assert.throws(() => decryptMfa(encrypted, key, 'user-b'));
});
