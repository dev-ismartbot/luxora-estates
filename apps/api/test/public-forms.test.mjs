import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { count, eq } from 'drizzle-orm';
import { startAuthFixture } from './auth-fixture.mjs';
import {
  appointments,
  enquiries,
  newsletterSubscriptions,
  properties,
  publicFormIdempotency,
  users,
} from '../dist/db/schema.js';

function browser(base) {
  return async function request(path, body, key) {
    return fetch(`${base}${path}`, {
      method: 'POST',
      headers: {
        Origin: 'http://localhost:3000',
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify(body),
    });
  };
}

async function setup(t, overrides) {
  const fixture = await startAuthFixture(0, 'http://localhost:3000', overrides);
  t.after(fixture.close);
  const owner = { id: randomUUID() };
  await fixture.db.insert(users).values({
    ...owner,
    name: `Forms Builder ${randomUUID()}`,
    email: `${randomUUID()}@example.com`,
    role: 'builder',
    createdAt: new Date(),
  });
  const propertyId = randomUUID();
  await fixture.db.insert(properties).values({
    id: propertyId,
    ownerId: owner.id,
    title: 'Public form test home',
    description: 'Test listing for public forms.',
    propertyType: 'Villa',
    listingType: 'sale',
    status: 'available',
    street: '10 Test Road',
    city: 'Pune',
    country: 'India',
    zip: '411001',
    latitude: null,
    longitude: null,
    bedrooms: 3,
    bathrooms: 2,
    features: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return { fixture, request: browser(fixture.base), propertyId };
}

function key() {
  return randomUUID();
}

test('enquiry saves normalized contact data and replays only the same payload', async (t) => {
  const ctx = await setup(t);
  const idempotencyKey = key();
  const input = {
    propertyId: ctx.propertyId,
    name: '  A Buyer  ',
    phone: '+91 (987) 654-3210',
    email: '  BUYER@Example.COM ',
    preferredDate: '2030-04-11',
    message: 'Please call after 5.',
  };
  const first = await ctx.request('/enquiries', input, idempotencyKey);
  assert.equal(first.status, 201, await first.clone().text());
  const firstBody = (await first.json()).data;
  assert.equal(firstBody.status, 'received');
  const replay = await ctx.request('/enquiries', input, idempotencyKey);
  assert.equal(replay.status, 201);
  assert.deepEqual((await replay.json()).data, firstBody);
  const conflict = await ctx.request(
    '/enquiries',
    { ...input, message: 'Changed message' },
    idempotencyKey,
  );
  assert.equal(conflict.status, 409);
  const [stored] = await ctx.fixture.db.select().from(enquiries);
  assert.equal(stored.name, 'A Buyer');
  assert.equal(stored.phone, '+919876543210');
  assert.equal(stored.email, 'buyer@example.com');
  assert.equal(
    await ctx.fixture.db
      .select({ total: count() })
      .from(enquiries)
      .then((rows) => rows[0].total),
    1,
  );
});

test('appointment preserves literal DATE/TIME, rejects a past date, and requires an idempotency key', async (t) => {
  const ctx = await setup(t);
  const past = await ctx.request(
    '/appointments',
    {
      propertyId: ctx.propertyId,
      visitType: 'video_tour',
      date: '2000-01-01',
      name: 'A Buyer',
      phone: '987-654-3210',
    },
    key(),
  );
  assert.equal(past.status, 400);

  const input = {
    propertyId: ctx.propertyId,
    visitType: 'site_visit',
    date: '2099-04-11',
    time: '10:35',
    name: 'A Buyer',
    phone: '(987) 654-3210',
    email: ' BUYER@Example.COM ',
    notes: 'Near lunch.',
  };
  const idempotencyKey = key();
  const response = await ctx.request('/appointments', input, idempotencyKey);
  assert.equal(response.status, 201, await response.clone().text());
  const data = (await response.json()).data;
  const replay = await ctx.request('/appointments', input, idempotencyKey);
  assert.deepEqual((await replay.json()).data, data);
  const [stored] = await ctx.fixture.db.select().from(appointments);
  assert.equal(stored.date, input.date);
  assert.equal(stored.time, '10:35:00');
  assert.equal(stored.phone, '9876543210');
  assert.equal(stored.email, 'buyer@example.com');

  const missingKey = await fetch(`${ctx.fixture.base}/appointments`, {
    method: 'POST',
    headers: { Origin: 'http://localhost:3000', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, date: '2099-05-01' }),
  });
  assert.equal(missingKey.status, 400);
});

test('unavailable properties are not accepted and newsletters are normalized, duplicate-safe, and key-bound', async (t) => {
  const ctx = await setup(t);
  await ctx.fixture.db
    .update(properties)
    .set({ status: 'pending' })
    .where(eq(properties.id, ctx.propertyId));
  const unavailable = await ctx.request(
    '/enquiries',
    {
      propertyId: ctx.propertyId,
      name: 'A Buyer',
      phone: '9876543210',
      email: 'buyer@example.com',
      preferredDate: '2030-04-11',
    },
    key(),
  );
  assert.equal(unavailable.status, 404);
  assert.equal((await ctx.fixture.db.select({ total: count() }).from(enquiries))[0].total, 0);

  const email = '  NEWS@Example.COM ';
  const firstKey = key();
  const created = await ctx.request('/newsletter/subscriptions', { email }, firstKey);
  assert.equal(created.status, 201);
  assert.deepEqual((await created.json()).data, { success: true });
  const replay = await ctx.request('/newsletter/subscriptions', { email }, firstKey);
  assert.equal(replay.status, 201);
  assert.deepEqual((await replay.json()).data, { success: true });
  const duplicateKey = key();
  const duplicate = await ctx.request(
    '/newsletter/subscriptions',
    { email: 'news@example.com' },
    duplicateKey,
  );
  assert.equal(duplicate.status, 200);
  assert.deepEqual((await duplicate.json()).data, { success: true });
  const keyConflict = await ctx.request(
    '/newsletter/subscriptions',
    { email: 'other@example.com' },
    duplicateKey,
  );
  assert.equal(keyConflict.status, 409);
  assert.equal(
    (await ctx.fixture.db.select({ total: count() }).from(newsletterSubscriptions))[0].total,
    1,
  );
  assert.equal(
    (await ctx.fixture.db.select({ total: count() }).from(publicFormIdempotency))[0].total,
    2,
  );
});

test('public form write limits are configurable per endpoint and return Retry-After', async (t) => {
  const ctx = await setup(t, { PUBLIC_WRITE_RATE_LIMIT: 2 });
  for (let index = 0; index < 2; index++) {
    const response = await ctx.request(
      '/newsletter/subscriptions',
      { email: `${index}@example.com` },
      key(),
    );
    assert.equal(response.status, 201);
  }
  const limited = await ctx.request(
    '/newsletter/subscriptions',
    { email: 'third@example.com' },
    key(),
  );
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers.get('retry-after')) > 0);
});
