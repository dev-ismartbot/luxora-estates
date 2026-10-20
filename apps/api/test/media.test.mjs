import test from 'node:test';
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { startAuthFixture } from './auth-fixture.mjs';
import { paymentOrders, subscriptionPlans, users } from '../dist/db/schema.js';
import { eq } from 'drizzle-orm';

const { Blob, FormData } = globalThis;

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jL3sAAAAASUVORK5CYII=',
  'base64',
);
const PROPERTY_FILE_LIMIT = 30 * 1024 * 1024;
const JPEG_PREFIX = Buffer.from([0xff, 0xd8, 0xff, 0x00]);

async function register(fixture, role = 'individual') {
  const origin = 'http://localhost:3000';
  const csrf = await fetch(`${fixture.base}/auth/csrf`, { headers: { Origin: origin } });
  const csrfValue = (await csrf.json()).data.csrfToken;
  const csrfCookie = csrf.headers
    .getSetCookie()
    .find((cookie) => cookie.startsWith('luxora_csrf='))
    ?.split(';', 1)[0];
  const response = await fetch(`${fixture.base}/auth/register`, {
    method: 'POST',
    headers: {
      Origin: origin,
      Cookie: csrfCookie ?? '',
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfValue,
    },
    body: JSON.stringify({
      name: `Profile ${randomUUID().slice(0, 8)}`,
      email: `${randomUUID()}@example.test`,
      password: 'StrongPass9',
      role,
    }),
  });
  assert.equal(response.status, 201);
  return (await response.json()).data;
}

async function request(fixture, path, token, init = {}) {
  return fetch(`${fixture.base}${path}`, {
    ...init,
    headers: {
      Origin: 'http://localhost:3000',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
}

function multipart(purpose, bytes, filename = 'upload.bin', type = 'application/octet-stream') {
  const body = new FormData();
  body.set('purpose', purpose);
  body.set('file', new Blob([bytes], { type }), filename);
  return body;
}

test('profile upload checks auth, signatures, size, ownership and public serialization', async (t) => {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const owner = await register(fixture);
  const other = await register(fixture);

  assert.equal(
    (
      await request(fixture, '/media/upload', null, {
        method: 'POST',
        body: multipart('profile-photo', PNG),
      })
    ).status,
    401,
  );
  const invalid = await request(fixture, '/media/upload', owner.accessToken, {
    method: 'POST',
    body: multipart('profile-photo', Buffer.from('not an image')),
  });
  assert.equal(invalid.status, 415, await invalid.text());
  const tooLarge = Buffer.alloc(5 * 1024 * 1024, 0);
  PNG.copy(tooLarge, 0);
  assert.equal(
    (
      await request(fixture, '/media/upload', owner.accessToken, {
        method: 'POST',
        body: multipart('profile-photo', tooLarge, 'large.png', 'image/png'),
      })
    ).status,
    413,
  );

  const uploadResponse = await request(fixture, '/media/upload', owner.accessToken, {
    method: 'POST',
    body: multipart('profile-photo', PNG, 'portrait.png', 'image/png'),
  });
  assert.equal(uploadResponse.status, 201);
  const uploaded = (await uploadResponse.json()).data;
  assert.deepEqual(Object.keys(uploaded).sort(), [
    'contentType',
    'kind',
    'mediaId',
    'sizeBytes',
    'uploadStatus',
    'url',
  ]);
  assert.equal(uploaded.uploadStatus, 'uploaded');
  assert.equal(uploaded.contentType, 'image/png');

  assert.equal(
    (
      await request(fixture, '/users/profile', other.accessToken, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoMediaId: uploaded.mediaId }),
      })
    ).status,
    404,
  );
  const saved = await request(fixture, '/users/profile', owner.accessToken, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bio: 'A short profile bio.', photoMediaId: uploaded.mediaId }),
  });
  assert.equal(saved.status, 200);
  const profile = (await saved.json()).data;
  assert.equal(profile.photoMediaId, uploaded.mediaId);
  assert.equal(profile.photoUrl, uploaded.url);
  assert.equal(profile.bio, 'A short profile bio.');
  assert.deepEqual(Object.keys(profile).sort(), [
    'bio',
    'company',
    'createdAt',
    'email',
    'entitlement',
    'id',
    'name',
    'phone',
    'photoMediaId',
    'photoUrl',
    'role',
    'specializations',
  ]);
  assert.equal(
    (
      await request(fixture, '/users/profile', owner.accessToken, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      })
    ).status,
    400,
  );

  const asset = await fetch(new URL(uploaded.url, fixture.base), {
    headers: { Origin: 'http://localhost:3000' },
  });
  assert.equal(asset.status, 200);
  assert.equal(asset.headers.get('content-type'), 'image/png');
  assert.equal(Buffer.from(await asset.arrayBuffer()).equals(PNG), true);

  const serializedBuilders = await request(fixture, '/users/builders', null);
  assert.equal(serializedBuilders.status, 200);
  const body = await serializedBuilders.json();
  assert.deepEqual(body.data, []);
  const row = await fixture.db.select().from(users);
  assert.equal(row.length, 2);
});

test('property-media upload accepts exactly 30 MiB and rejects the next byte', async (t) => {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const builder = await register(fixture, 'builder');
  const maximum = Buffer.alloc(PROPERTY_FILE_LIMIT);
  JPEG_PREFIX.copy(maximum);

  const accepted = await request(fixture, '/media/upload', builder.accessToken, {
    method: 'POST',
    body: multipart('property-media', maximum, 'maximum.jpg', 'image/jpeg'),
  });
  assert.equal(accepted.status, 201);
  const metadata = (await accepted.json()).data;
  assert.equal(metadata.sizeBytes, PROPERTY_FILE_LIMIT);
  assert.equal(metadata.contentType, 'image/jpeg');

  const overLimit = Buffer.alloc(PROPERTY_FILE_LIMIT + 1);
  JPEG_PREFIX.copy(overLimit);
  const rejected = await request(fixture, '/media/upload', builder.accessToken, {
    method: 'POST',
    body: multipart('property-media', overLimit, 'over-limit.jpg', 'image/jpeg'),
  });
  assert.equal(rejected.status, 413, await rejected.text());
});

test('builder profile fields and soft deletion enforce account and payment boundaries', async (t) => {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const builder = await register(fixture, 'builder');
  const changed = await request(fixture, '/users/profile', builder.accessToken, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ company: 'Studio House', specializations: ['Villas', 'Apartments'] }),
  });
  assert.equal(changed.status, 200);
  const profile = (await changed.json()).data;
  assert.equal(profile.company, 'Studio House');
  assert.deepEqual(profile.specializations, ['Villas', 'Apartments']);
  const anotherBuilder = await register(fixture, 'builder');
  const duplicateCompany = await request(fixture, '/users/profile', anotherBuilder.accessToken, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ company: '  studio house  ' }),
  });
  assert.equal(duplicateCompany.status, 409);
  assert.equal(
    (await duplicateCompany.json()).error.message,
    'A builder account already uses this company name.',
  );
  const listed = await request(fixture, '/users/builders', null);
  const publicBuilder = (await listed.json()).data.find((item) => item.id === builder.user.id);
  assert.ok(publicBuilder);
  assert.equal(publicBuilder.id, builder.user.id);
  assert.equal('email' in publicBuilder, false);
  assert.equal('role' in publicBuilder, false);

  const admin = await register(fixture);
  await fixture.db.update(users).set({ role: 'admin' }).where(eq(users.id, admin.user.id));
  const adminDetail = await request(fixture, `/users/${builder.user.id}`, admin.accessToken);
  assert.equal(adminDetail.status, 200);
  const adminData = (await adminDetail.json()).data;
  assert.equal(adminData.email, builder.user.email);
  assert.equal('passwordHash' in adminData, false);

  const planId = randomUUID();
  await fixture.db.insert(subscriptionPlans).values({
    id: planId,
    name: 'isolated test plan',
    price: '100',
    currency: 'INR',
    propertyLimit: 1,
    duration: '30 days',
    active: true,
    createdAt: new Date(),
  });
  await fixture.db.insert(paymentOrders).values({
    id: randomUUID(),
    userId: builder.user.id,
    planId,
    planSnapshot: { id: planId },
    chargedAmount: '100',
    chargedCurrency: 'INR',
    status: 'pending',
    createdAt: new Date(),
  });
  assert.equal(
    (await request(fixture, '/users/profile', builder.accessToken, { method: 'DELETE' })).status,
    409,
  );
  const stillActive = await fixture.db.select().from(users).where(eq(users.id, builder.user.id));
  assert.equal(stillActive[0].deletedAt, null);

  await fixture.db.update(paymentOrders).set({ status: 'failed' });
  assert.equal(
    (await request(fixture, `/users/${builder.user.id}`, admin.accessToken, { method: 'DELETE' }))
      .status,
    204,
  );
  const deleted = await fixture.db.select().from(users).where(eq(users.id, builder.user.id));
  assert.ok(deleted[0].deletedAt instanceof Date);
  assert.equal((await request(fixture, '/auth/session', builder.accessToken)).status, 401);
  assert.equal((await request(fixture, `/users/builders/${builder.user.id}`, null)).status, 404);
});

test('storage success followed by database failure keeps the unreferenced file', async (t) => {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const owner = await register(fixture);
  await fixture.pool.query(`
    CREATE FUNCTION reject_media_insert() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN RAISE EXCEPTION 'isolated upload test failure'; END;
    $$
  `);
  await fixture.pool.query(`
    CREATE TRIGGER reject_media_insert BEFORE INSERT ON property_media
    FOR EACH ROW EXECUTE FUNCTION reject_media_insert()
  `);
  const response = await request(fixture, '/media/upload', owner.accessToken, {
    method: 'POST',
    body: multipart('profile-photo', PNG, 'portrait.png', 'image/png'),
  });
  assert.equal(response.status, 500);
  const rows = await readdir(join(fixture.mediaDirectory, owner.user.id));
  assert.equal(rows.length, 1);
  assert.match(rows[0], /^[a-f0-9-]{36}\.png$/);
});
