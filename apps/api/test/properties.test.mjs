import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { and, eq } from 'drizzle-orm';
import { startAuthFixture } from './auth-fixture.mjs';
import {
  properties,
  propertyDeletionRequests,
  propertyEditRequests,
  propertyMedia,
  subscriptionPlans,
  paymentOrders,
  verifiedPaymentEvents,
  entitlementHistory,
  systemSettings,
  users,
} from '../dist/db/schema.js';

function browser(base) {
  const cookies = new Map();
  let csrf;
  async function request(path, { method = 'GET', body, token, ...extra } = {}) {
    const headers = {
      Origin: 'http://localhost:3000',
      Cookie: [...cookies].map(([key, value]) => `${key}=${value}`).join('; '),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    };
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
      ...extra,
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const [key, value] = pair.split('=');
      if (value) cookies.set(key, value);
      else cookies.delete(key);
    }
    return response;
  }
  return {
    request,
    async register(role = 'builder') {
      await request('/auth/csrf');
      const csrfResponse = await request('/auth/csrf');
      csrf = (await csrfResponse.json()).data.csrfToken;
      const response = await request('/auth/register', {
        method: 'POST',
        body: {
          name: `Property Test ${randomUUID()}`,
          email: `${randomUUID()}@example.com`,
          password: 'StrongPass9',
          role,
        },
      });
      assert.equal(response.status, 201, await response.clone().text());
      return (await response.json()).data;
    },
  };
}

const input = (mediaIds, overrides = {}) => ({
  title: 'Harbor Residence',
  description: 'A completed test home with a private garden.',
  propertyType: 'Villa',
  listingType: 'sale',
  street: '10 Shore Road',
  city: 'Kochi',
  country: 'India',
  zip: '682001',
  latitude: 9.9312,
  longitude: 76.2673,
  bedrooms: 3,
  bathrooms: 2,
  features: ['Garden'],
  price: { mode: 'fixed', currency: 'INR', amount: '12500000.00' },
  mediaIds,
  ...overrides,
});

async function setup(t, allowance = 10) {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const builderBrowser = browser(fixture.base);
  const builder = await builderBrowser.register();
  const [user] = await fixture.db.select().from(users).where(eq(users.id, builder.user.id));
  await fixture.db
    .insert(systemSettings)
    .values({ key: 'FREE_PROPERTY_LIMIT', value: allowance, createdAt: new Date() });
  async function addMedia(ownerId, kind = 'image') {
    const id = randomUUID();
    const ownerDirectory = join(fixture.mediaDirectory, ownerId);
    await mkdir(ownerDirectory, { recursive: true });
    await writeFile(join(ownerDirectory, `${id}.jpg`), Buffer.from([0xff, 0xd8, 0xff, 0x00]));
    await fixture.db
      .insert(propertyMedia)
      .values({ id, ownerId, url: `${ownerId}/${id}.jpg`, kind, uploadStatus: 'uploaded' });
    return id;
  }
  const adminBrowser = browser(fixture.base);
  const admin = await adminBrowser.register();
  await fixture.db.update(users).set({ role: 'admin' }).where(eq(users.id, admin.user.id));
  const adminLogin = await adminBrowser.request('/auth/login', {
    method: 'POST',
    body: { email: admin.user.email, password: 'StrongPass9' },
  });
  assert.equal(adminLogin.status, 200, await adminLogin.clone().text());
  return {
    fixture,
    builderBrowser,
    builder,
    adminBrowser,
    admin: (await adminLogin.json()).data,
    addMedia,
    user,
  };
}

test('builder listing lifecycle enforces ownership, moderation conflicts, saved reasons, prior state and soft-delete release', async (t) => {
  const ctx = await setup(t, 1);
  const image = await ctx.addMedia(ctx.builder.user.id);
  const create = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([image]),
  });
  assert.equal(create.status, 201, await create.clone().text());
  const property = (await create.json()).data;
  assert.equal(property.status, 'pending');
  assert.equal(
    (await ctx.builderBrowser.request(`/media/${image}/content.jpg`)).status,
    404,
    'unapproved listing media is hidden publicly',
  );
  assert.equal(
    (
      await ctx.builderBrowser.request(`/media/${image}/content.jpg`, {
        token: ctx.builder.accessToken,
      })
    ).status,
    200,
    'owner can preview own pending media',
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/media/${image}/content.jpg`, {
        token: ctx.admin.accessToken,
      })
    ).status,
    200,
    'admin can review pending listing media',
  );
  assert.equal(
    (
      await ctx.builderBrowser.request('/properties/admin/approve/' + property.id, {
        method: 'PATCH',
        token: ctx.builder.accessToken,
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve/${property.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    200,
  );
  assert.equal(
    (await ctx.builderBrowser.request(`/media/${image}/content.jpg`)).status,
    200,
    'approved listing media is public',
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve/${property.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    409,
    'stale listing review is rejected',
  );

  const revised = await ctx.addMedia(ctx.builder.user.id);
  const editInput = input([revised], { title: 'Harbor Residence Revised' });
  const edit = await ctx.builderBrowser.request(`/properties/request-edit/${property.id}`, {
    method: 'PATCH',
    token: ctx.builder.accessToken,
    body: editInput,
  });
  assert.equal(edit.status, 201, await edit.clone().text());
  assert.equal((await edit.json()).data.pendingEdit, true);
  assert.equal(
    (await ctx.fixture.db.select().from(properties).where(eq(properties.id, property.id)))[0].title,
    'Harbor Residence',
    'proposal does not change the original',
  );
  const [proposal] = await ctx.fixture.db
    .select()
    .from(propertyEditRequests)
    .where(eq(propertyEditRequests.propertyId, property.id));
  assert.equal(proposal.status, 'pending');
  assert.equal(
    (
      await ctx.builderBrowser.request(`/properties/request-delete/${property.id}`, {
        method: 'POST',
        token: ctx.builder.accessToken,
        body: { reason: 'Duplicate entry' },
      })
    ).status,
    409,
    'delete conflicts with edit',
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve-edit/${proposal.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    200,
  );
  const applied = (
    await ctx.fixture.db.select().from(properties).where(eq(properties.id, property.id))
  )[0];
  assert.equal(applied.title, 'Harbor Residence Revised');
  assert.equal(applied.status, 'available', 'edit preserves prior moderation status');
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve-edit/${proposal.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    409,
    'resolved edit cannot be applied a second time',
  );
  const attached = await ctx.fixture.db
    .select()
    .from(propertyMedia)
    .where(eq(propertyMedia.propertyId, property.id));
  assert.deepEqual(
    attached.map((item) => item.id),
    [revised],
  );

  const rejectedEditMedia = await ctx.addMedia(ctx.builder.user.id);
  const rejectedEdit = await ctx.builderBrowser.request(`/properties/request-edit/${property.id}`, {
    method: 'PATCH',
    token: ctx.builder.accessToken,
    body: input([rejectedEditMedia], { title: 'Rejected proposal' }),
  });
  assert.equal(rejectedEdit.status, 201);
  const [rejectedRequest] = await ctx.fixture.db
    .select()
    .from(propertyEditRequests)
    .where(
      and(
        eq(propertyEditRequests.propertyId, property.id),
        eq(propertyEditRequests.status, 'pending'),
      ),
    );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/reject-edit/${rejectedRequest.id}`, {
        method: 'DELETE',
        token: ctx.admin.accessToken,
      })
    ).status,
    204,
  );
  const unchanged = (
    await ctx.fixture.db.select().from(properties).where(eq(properties.id, property.id))
  )[0];
  assert.equal(
    unchanged.title,
    'Harbor Residence Revised',
    'rejected proposal leaves original unchanged',
  );
  const stillAttached = await ctx.fixture.db
    .select()
    .from(propertyMedia)
    .where(eq(propertyMedia.propertyId, property.id));
  assert.deepEqual(
    stillAttached.map((item) => item.id),
    [revised],
  );

  const deletion = await ctx.builderBrowser.request(`/properties/request-delete/${property.id}`, {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: { reason: 'No longer available' },
  });
  assert.equal(deletion.status, 201);
  assert.equal((await deletion.json()).data.status, 'deletion_pending');
  assert.equal(
    (await ctx.builderBrowser.request(`/media/${revised}/content.jpg`)).status,
    404,
    'deletion-pending media is hidden publicly',
  );
  const [deleteRequest] = await ctx.fixture.db
    .select()
    .from(propertyDeletionRequests)
    .where(eq(propertyDeletionRequests.propertyId, property.id));
  assert.equal(deleteRequest.reason, 'No longer available');
  const capturedUpdatedAt = new Date(deleteRequest.priorState.updatedAt).toISOString();
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/reject-delete/${property.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    200,
  );
  const restored = (
    await ctx.fixture.db.select().from(properties).where(eq(properties.id, property.id))
  )[0];
  assert.equal(restored.status, 'available', 'rejection restores captured prior status');
  assert.equal(
    restored.updatedAt.toISOString(),
    capturedUpdatedAt,
    'rejection restores captured property state',
  );

  assert.equal(
    (
      await ctx.builderBrowser.request('/properties', {
        method: 'POST',
        token: ctx.builder.accessToken,
        body: input([await ctx.addMedia(ctx.builder.user.id)]),
      })
    ).status,
    409,
    'pending/active listing occupies the only slot',
  );
  assert.equal(
    (
      await ctx.builderBrowser.request(`/properties/request-delete/${property.id}`, {
        method: 'POST',
        token: ctx.builder.accessToken,
        body: {},
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve-delete/${property.id}`, {
        method: 'DELETE',
        token: ctx.admin.accessToken,
      })
    ).status,
    204,
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve-delete/${property.id}`, {
        method: 'DELETE',
        token: ctx.admin.accessToken,
      })
    ).status,
    409,
    'resolved deletion cannot be approved again',
  );
  const removed = (
    await ctx.fixture.db.select().from(properties).where(eq(properties.id, property.id))
  )[0];
  assert.ok(removed.deletedAt);
  const replacementMedia = await ctx.addMedia(ctx.builder.user.id);
  assert.equal(
    (
      await ctx.builderBrowser.request('/properties', {
        method: 'POST',
        token: ctx.builder.accessToken,
        body: input([replacementMedia]),
      })
    ).status,
    201,
    'soft deletion releases one effective slot',
  );
});

test('builder can submit a canonical-city listing without invented coordinates', async (t) => {
  const ctx = await setup(t, 1);
  const image = await ctx.addMedia(ctx.builder.user.id);
  const withoutPoint = input([image]);
  delete withoutPoint.latitude;
  delete withoutPoint.longitude;
  const created = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: withoutPoint,
  });
  assert.equal(created.status, 201, await created.clone().text());
  const property = (await created.json()).data;
  assert.equal(property.latitude, null);
  assert.equal(property.longitude, null);
});

test('favorites are private, unique, removable and retain hidden listings as safe markers', async (t) => {
  const ctx = await setup(t);
  assert.equal(
    (await ctx.builderBrowser.request('/favorites')).status,
    401,
    'visitors cannot read favorites',
  );
  const image = await ctx.addMedia(ctx.builder.user.id);
  const created = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([image]),
  });
  const property = (await created.json()).data;
  assert.equal(created.status, 201);
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve/${property.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    200,
  );

  const save = () =>
    ctx.builderBrowser.request(`/favorites/${property.id}`, {
      method: 'POST',
      token: ctx.builder.accessToken,
    });
  const firstSave = await save();
  assert.equal(firstSave.status, 201, await firstSave.clone().text());
  assert.equal((await save()).status, 200, 'repeat save is idempotent');
  let listed = await ctx.builderBrowser.request('/favorites', { token: ctx.builder.accessToken });
  assert.equal(listed.status, 200);
  let items = (await listed.json()).data;
  assert.equal(items.length, 1);
  assert.equal(items[0].property.id, property.id);
  assert.equal(items[0].unavailable, false);

  const otherBrowser = browser(ctx.fixture.base);
  const other = await otherBrowser.register('individual');
  assert.equal(
    (await otherBrowser.request('/favorites', { token: other.accessToken })).status,
    200,
  );
  assert.deepEqual(
    (await (await otherBrowser.request('/favorites', { token: other.accessToken })).json()).data,
    [],
  );
  assert.equal(
    (
      await otherBrowser.request(`/favorites/${property.id}`, {
        method: 'DELETE',
        token: other.accessToken,
      })
    ).status,
    404,
    'another account cannot remove this user favorite',
  );

  assert.equal(
    (
      await ctx.builderBrowser.request(`/properties/request-delete/${property.id}`, {
        method: 'POST',
        token: ctx.builder.accessToken,
        body: {},
      })
    ).status,
    201,
  );
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve-delete/${property.id}`, {
        method: 'DELETE',
        token: ctx.admin.accessToken,
      })
    ).status,
    204,
  );
  listed = await ctx.builderBrowser.request('/favorites', { token: ctx.builder.accessToken });
  items = (await listed.json()).data;
  assert.equal(items[0].unavailable, true);
  assert.equal(items[0].property, null);
  assert.equal(
    (
      await ctx.builderBrowser.request(`/favorites/${property.id}`, {
        method: 'POST',
        token: ctx.builder.accessToken,
      })
    ).status,
    404,
    'hidden properties cannot be newly saved',
  );
  assert.equal(
    (
      await ctx.builderBrowser.request(`/favorites/${property.id}`, {
        method: 'DELETE',
        token: ctx.builder.accessToken,
      })
    ).status,
    204,
    'hidden favorite remains removable',
  );
  const absent = await ctx.builderBrowser.request(`/favorites/${property.id}`, {
    method: 'DELETE',
    token: ctx.builder.accessToken,
  });
  assert.equal(absent.status, 404);
  assert.equal((await absent.json()).error.code, 'FAVORITE_NOT_FOUND');
});

test('listing quota is locked per builder and only one concurrent submission can use the final slot', async (t) => {
  const ctx = await setup(t, 1);
  const mediaA = await ctx.addMedia(ctx.builder.user.id);
  const mediaB = await ctx.addMedia(ctx.builder.user.id);
  const [a, b] = await Promise.all([
    ctx.builderBrowser.request('/properties', {
      method: 'POST',
      token: ctx.builder.accessToken,
      body: input([mediaA]),
    }),
    ctx.builderBrowser.request('/properties', {
      method: 'POST',
      token: ctx.builder.accessToken,
      body: input([mediaB], { title: 'Second listing' }),
    }),
  ]);
  assert.deepEqual([a.status, b.status].sort(), [201, 409]);
  const rows = await ctx.fixture.db
    .select()
    .from(properties)
    .where(eq(properties.ownerId, ctx.builder.user.id));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].status, 'pending');
});

test('quota mutations fail closed if no FREE_PROPERTY_LIMIT is configured', async (t) => {
  const ctx = await setup(t, 0);
  await ctx.fixture.db.delete(systemSettings).where(eq(systemSettings.key, 'FREE_PROPERTY_LIMIT'));
  const preflight = await ctx.builderBrowser.request('/properties/my-allowance', {
    token: ctx.builder.accessToken,
  });
  assert.equal(preflight.status, 503, await preflight.clone().text());
  const mediaId = await ctx.addMedia(ctx.builder.user.id);
  const response = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([mediaId]),
  });
  assert.equal(response.status, 503);
  assert.equal((await ctx.fixture.db.select().from(properties)).length, 0);
});

test('builder allowance preflight reports configured capacity and original usage', async (t) => {
  const ctx = await setup(t, 2);
  const first = await ctx.builderBrowser.request('/properties/my-allowance', {
    token: ctx.builder.accessToken,
  });
  assert.equal(first.status, 200, await first.clone().text());
  assert.deepEqual((await first.json()).data, { limit: 2, used: 0, remaining: 2 });

  const mediaId = await ctx.addMedia(ctx.builder.user.id);
  const created = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([mediaId]),
  });
  assert.equal(created.status, 201, await created.clone().text());

  const after = await ctx.builderBrowser.request('/properties/my-allowance', {
    token: ctx.builder.accessToken,
  });
  assert.deepEqual((await after.json()).data, { limit: 2, used: 1, remaining: 1 });
});

test('plan administration validates stable plans, limits access to admins, and blocks unresolved deletion', async (t) => {
  const ctx = await setup(t, 3);
  assert.equal(
    (
      await ctx.builderBrowser.request('/subscription/admin/plans', {
        token: ctx.builder.accessToken,
      })
    ).status,
    403,
  );
  const createdResponse = await ctx.adminBrowser.request('/subscription/admin/plans', {
    method: 'POST',
    token: ctx.admin.accessToken,
    body: {
      name: 'Starter',
      price: '10.00',
      currency: 'INR',
      propertyLimit: 2,
      durationDays: 30,
      active: true,
    },
  });
  assert.equal(createdResponse.status, 201, await createdResponse.clone().text());
  const plan = (await createdResponse.json()).data;
  assert.match(plan.id, /^[0-9a-f-]{36}$/);
  assert.equal(plan.durationDays, 30);
  assert.equal((await ctx.builderBrowser.request('/subscription/plans')).status, 200);
  const duplicate = await ctx.adminBrowser.request('/subscription/admin/plans', {
    method: 'POST',
    token: ctx.admin.accessToken,
    body: {
      name: ' starter ',
      price: '20',
      currency: 'USD',
      propertyLimit: 4,
      durationDays: 7,
      active: true,
    },
  });
  assert.equal(duplicate.status, 409);
  const orderId = randomUUID();
  await ctx.fixture.db.insert(paymentOrders).values({
    id: orderId,
    userId: ctx.builder.user.id,
    planId: plan.id,
    planSnapshot: { durationDays: 30 },
    chargedAmount: '10.00',
    chargedCurrency: 'INR',
    status: 'pending',
    createdAt: new Date(),
  });
  await ctx.fixture.db.delete(systemSettings).where(eq(systemSettings.key, 'FREE_PROPERTY_LIMIT'));
  const missingFallback = await ctx.adminBrowser.request(`/subscription/admin/plans/${plan.id}`, {
    method: 'DELETE',
    token: ctx.admin.accessToken,
  });
  assert.equal(missingFallback.status, 503);
  await ctx.fixture.db.insert(systemSettings).values({
    key: 'FREE_PROPERTY_LIMIT',
    value: 3,
    createdAt: new Date(),
  });
  const blocked = await ctx.adminBrowser.request(`/subscription/admin/plans/${plan.id}`, {
    method: 'DELETE',
    token: ctx.admin.accessToken,
  });
  assert.equal(blocked.status, 409);
  await ctx.fixture.db
    .update(paymentOrders)
    .set({ status: 'captured' })
    .where(eq(paymentOrders.id, orderId));
  const capturedBlocked = await ctx.adminBrowser.request(`/subscription/admin/plans/${plan.id}`, {
    method: 'DELETE',
    token: ctx.admin.accessToken,
  });
  assert.equal(capturedBlocked.status, 409);
  await ctx.fixture.db
    .update(paymentOrders)
    .set({ status: 'failed' })
    .where(eq(paymentOrders.id, orderId));
  const removed = await ctx.adminBrowser.request(`/subscription/admin/plans/${plan.id}`, {
    method: 'DELETE',
    token: ctx.admin.accessToken,
  });
  assert.equal(removed.status, 204);
  const [retained] = await ctx.fixture.db
    .select()
    .from(subscriptionPlans)
    .where(eq(subscriptionPlans.id, plan.id));
  assert.equal(retained.active, false);
});

test('plan edits affect current allowance while expiry remains tied to the purchased snapshot', async (t) => {
  const ctx = await setup(t, 5);
  const planResponse = await ctx.adminBrowser.request('/subscription/admin/plans', {
    method: 'POST',
    token: ctx.admin.accessToken,
    body: {
      name: 'Snapshot plan',
      price: '12.50',
      currency: 'INR',
      propertyLimit: 2,
      durationDays: 30,
      active: true,
    },
  });
  const plan = (await planResponse.json()).data;
  const orderId = randomUUID();
  const eventId = randomUUID();
  const startedAt = new Date(Date.now() - 2 * 86_400_000);
  await ctx.fixture.db.insert(paymentOrders).values({
    id: orderId,
    userId: ctx.builder.user.id,
    planId: plan.id,
    planSnapshot: { duration: '30 days', price: '12.50', currency: 'INR' },
    chargedAmount: '12.50',
    chargedCurrency: 'INR',
    status: 'applied',
    createdAt: startedAt,
  });
  await ctx.fixture.db.insert(verifiedPaymentEvents).values({
    id: eventId,
    orderId,
    provider: 'razorpay',
    providerEventId: randomUUID(),
    providerPaymentId: randomUUID(),
    eventType: 'captured',
    successful: true,
    receivedAt: startedAt,
    verifiedAt: startedAt,
  });
  await ctx.fixture.db.insert(entitlementHistory).values({
    id: randomUUID(),
    userId: ctx.builder.user.id,
    planId: plan.id,
    sourceOrderId: orderId,
    sourceEventId: eventId,
    sourceEventSuccessful: true,
    startedAt,
    endedAt: null,
    status: 'active',
  });
  const updated = await ctx.adminBrowser.request(`/subscription/admin/plans/${plan.id}`, {
    method: 'PATCH',
    token: ctx.admin.accessToken,
    body: { propertyLimit: 4, durationDays: 1, price: '99.00' },
  });
  assert.equal(updated.status, 200, await updated.clone().text());
  const profile = await ctx.builderBrowser.request('/users/profile', {
    token: ctx.builder.accessToken,
  });
  const entitlement = (await profile.json()).data.entitlement;
  assert.equal(entitlement.planId, plan.id);
  assert.equal(entitlement.limit, 4);
  assert.equal(entitlement.configured, true);
  assert.equal(new Date(entitlement.expiresAt).getTime(), startedAt.getTime() + 30 * 86_400_000);
  await ctx.adminBrowser.request(`/subscription/admin/plans/${plan.id}`, {
    method: 'PATCH',
    token: ctx.admin.accessToken,
    body: { active: false },
  });
  const afterDeactivation = await ctx.builderBrowser.request('/users/profile', {
    token: ctx.builder.accessToken,
  });
  assert.equal((await afterDeactivation.json()).data.entitlement.planId, plan.id);
});

test('admin can configure the single FREE allowance and invalid settings are rejected', async (t) => {
  const ctx = await setup(t, 3);
  const saved = await ctx.adminBrowser.request('/subscription/admin/settings', {
    method: 'POST',
    token: ctx.admin.accessToken,
    body: { key: 'FREE_PROPERTY_LIMIT', value: 0 },
  });
  assert.equal(saved.status, 200, await saved.clone().text());
  assert.equal((await saved.json()).data.freePropertyLimit, 0);
  const invalid = await ctx.adminBrowser.request('/subscription/admin/settings', {
    method: 'POST',
    token: ctx.admin.accessToken,
    body: { key: 'OTHER_SETTING', value: 10 },
  });
  assert.equal(invalid.status, 400);
  const allowance = await ctx.builderBrowser.request('/properties/my-allowance', {
    token: ctx.builder.accessToken,
  });
  assert.deepEqual((await allowance.json()).data, { limit: 0, used: 0, remaining: 0 });
});

test('public discovery filters, sorts pages, serializes details and excludes hidden listings', async (t) => {
  const ctx = await setup(t, 5);
  const now = new Date();
  const ids = {
    local: randomUUID(),
    foreign: randomUUID(),
    pending: randomUUID(),
    deleting: randomUUID(),
    removed: randomUUID(),
  };
  await ctx.fixture.db
    .update(users)
    .set({ company: 'Harbor & Stone', phone: '+919876543210', bio: 'A local demo builder.' })
    .where(eq(users.id, ctx.builder.user.id));
  const base = (id, title, status, overrides = {}) => ({
    id,
    ownerId: ctx.builder.user.id,
    title,
    description: 'A quiet modern home with generous light.',
    propertyType: 'Villa',
    listingType: 'sale',
    status,
    street: '12 Shore Road',
    city: 'Kochi',
    country: 'India',
    zip: '682001',
    latitude: '9.931200',
    longitude: '76.267300',
    bedrooms: 3,
    bathrooms: 2,
    features: ['Garden', 'Terrace'],
    priceMode: 'fixed',
    priceCurrency: 'INR',
    priceAmount: '12000000.00',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  });
  await ctx.fixture.db.insert(properties).values([
    base(ids.local, 'Harbor Residence', 'available'),
    base(ids.foreign, 'Harbor Residence USD', 'available', {
      title: 'Harbor Residence USD',
      city: 'Kochi',
      propertyType: 'Apartment',
      bedrooms: 2,
      priceCurrency: 'USD',
      priceAmount: '100000.00',
      latitude: '9.932000',
      longitude: '76.268000',
    }),
    base(ids.pending, 'Pending Residence', 'pending'),
    base(ids.deleting, 'Deletion Pending Residence', 'deletion_pending'),
    base(ids.removed, 'Removed Residence', 'available', { deletedAt: now }),
  ]);
  const media = await ctx.addMedia(ctx.builder.user.id);
  await ctx.fixture.db
    .update(propertyMedia)
    .set({ propertyId: ids.local, displayOrder: 0 })
    .where(eq(propertyMedia.id, media));

  const search = await ctx.builderBrowser.request('/properties/search?country=india&city=KOCHI', {
    token: ctx.builder.accessToken,
  });
  assert.equal(search.status, 200, await search.clone().text());
  const results = (await search.json()).data;
  assert.equal(results.length, 2, 'only available undeleted listings are public');
  assert.deepEqual(
    results.map((item) => item.id),
    [ids.local, ids.foreign].sort(),
    'default order uses newest then stable ID',
  );
  assert.equal('email' in results[0].builder, false, 'public builder serialization omits email');
  assert.equal('ownerId' in results[0], false);
  assert.equal(results.find((item) => item.id === ids.local).coverMedia.id, media);

  const budget = await ctx.builderBrowser.request('/properties/search?maxPriceInr=9000000', {
    token: ctx.builder.accessToken,
  });
  assert.deepEqual(
    (await budget.json()).data.map((item) => item.id),
    [ids.foreign],
  );
  const bedrooms = await ctx.builderBrowser.request('/properties/search?minBedrooms=3', {
    token: ctx.builder.accessToken,
  });
  assert.deepEqual(
    (await bedrooms.json()).data.map((item) => item.id),
    [ids.local],
  );
  const withinRadius = await ctx.builderBrowser.request(
    '/properties/search?latitude=9.9312&longitude=76.2673&radiusKm=1',
    { token: ctx.builder.accessToken },
  );
  assert.deepEqual(
    (await withinRadius.json()).data.map((item) => item.id).sort(),
    [ids.local, ids.foreign].sort(),
  );

  const page = await ctx.builderBrowser.request('/properties/search?page=1&limit=1', {
    token: ctx.builder.accessToken,
  });
  assert.equal(page.status, 200);
  assert.deepEqual((await page.json()).data.pagination, { page: 1, limit: 1, total: 2 });
  assert.equal(
    (
      await ctx.builderBrowser.request('/properties/search?page=1', {
        token: ctx.builder.accessToken,
      })
    ).status,
    400,
  );

  const detail = await ctx.builderBrowser.request(`/properties/${ids.local}`, {
    token: ctx.builder.accessToken,
  });
  assert.equal(detail.status, 200, await detail.clone().text());
  const detailData = (await detail.json()).data;
  assert.equal(detailData.media[0].id, media);
  assert.equal(detailData.builder.company, 'Harbor & Stone');
  for (const hiddenId of [ids.pending, ids.deleting, ids.removed])
    assert.equal((await ctx.builderBrowser.request(`/properties/${hiddenId}`)).status, 404);

  const countries = await ctx.builderBrowser.request('/properties/countries');
  assert.deepEqual((await countries.json()).data, ['India']);
  const cities = await ctx.builderBrowser.request('/properties/cities?country= INDIA ');
  assert.deepEqual((await cities.json()).data, ['Kochi']);
  const stats = await ctx.builderBrowser.request('/properties/stats');
  assert.deepEqual((await stats.json()).data, {
    availableListings: 2,
    builderAccounts: 1,
    countries: 1,
    cities: 1,
  });
  const maximum = await ctx.builderBrowser.request('/properties/max-price');
  assert.deepEqual((await maximum.json()).data, { maxPriceInr: '12000000.00' });
  const rates = await ctx.builderBrowser.request('/properties/exchange-rates');
  assert.deepEqual((await rates.json()).data.ratesToInr, {
    INR: '1',
    USD: '83',
    EUR: '90',
    GBP: '105',
    AED: '22.6',
  });
  const agencyListings = await ctx.builderBrowser.request(
    `/properties/builders/${ctx.builder.user.id}`,
  );
  assert.equal((await agencyListings.json()).data.length, 2);
});

test('edit proposals do not consume listing allowance and owners cannot read another builder listing', async (t) => {
  const ctx = await setup(t, 2);
  const originalMedia = await ctx.addMedia(ctx.builder.user.id);
  const created = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([originalMedia]),
  });
  assert.equal(created.status, 201);
  const property = (await created.json()).data;
  assert.equal(
    (
      await ctx.adminBrowser.request(`/properties/admin/approve/${property.id}`, {
        method: 'PATCH',
        token: ctx.admin.accessToken,
      })
    ).status,
    200,
  );

  const otherBrowser = browser(ctx.fixture.base);
  const other = await otherBrowser.register();
  assert.equal(
    (await otherBrowser.request(`/properties/${property.id}/owner`, { token: other.accessToken }))
      .status,
    404,
  );
  assert.equal(
    (
      await otherBrowser.request(`/media/${originalMedia}/content.jpg`, {
        token: other.accessToken,
      })
    ).status,
    200,
    'available listing media is public to other users',
  );

  const proposedMedia = await ctx.addMedia(ctx.builder.user.id);
  assert.equal(
    (
      await ctx.builderBrowser.request(`/properties/request-edit/${property.id}`, {
        method: 'PATCH',
        token: ctx.builder.accessToken,
        body: input([proposedMedia], { title: 'Proposed update' }),
      })
    ).status,
    201,
  );
  const secondMedia = await ctx.addMedia(ctx.builder.user.id);
  assert.equal(
    (
      await ctx.builderBrowser.request('/properties', {
        method: 'POST',
        token: ctx.builder.accessToken,
        body: input([secondMedia], { title: 'Second original' }),
      })
    ).status,
    201,
    'allowance counts original listings, not their edit revisions',
  );
});

test('enterprise inventory scopes development and asset creation, protects drafts, and enforces lifecycle versions', async (t) => {
  const ctx = await setup(t);
  const owner = ctx.builder.accessToken;
  const otherBrowser = browser(ctx.fixture.base);
  const other = await otherBrowser.register();
  async function write(path, body, token = owner, method = 'POST') {
    const response = await ctx.builderBrowser.request(path, { method, body, token });
    return { response, data: (await response.json()).data };
  }
  const org = await write('/inventory/organizations', {
    name: 'Harbor Group',
    legalName: 'Harbor Group Private Limited',
    countryCode: 'IN',
  });
  assert.equal(org.response.status, 201);
  const projectInput = {
    organizationId: org.data.id,
    name: 'Harbor Gardens',
    country: 'India',
    city: 'Kochi',
    description: 'A residential development.',
    status: 'ready',
    amenities: ['Garden'],
  };
  const forbidden = await write('/inventory/developments', projectInput, other.accessToken);
  assert.equal(forbidden.response.status, 404);
  const project = await write('/inventory/developments', projectInput);
  assert.equal(project.response.status, 201);
  const image = await ctx.addMedia(ctx.builder.user.id);
  const missingUnits = await write(
    '/properties',
    input([image], { organizationId: org.data.id, developmentId: project.data.id }),
  );
  assert.equal(missingUnits.response.status, 400);
  const configuration = await write('/inventory/unit-types', {
    developmentId: project.data.id,
    name: '3 bedroom residence',
    bedrooms: 3,
    bathrooms: 2,
    areas: [{ amount: '140', unit: 'sqm', basis: 'carpet' }],
  });
  assert.equal(configuration.response.status, 201);
  const created = await write(
    '/properties',
    input([image], {
      organizationId: org.data.id,
      developmentId: project.data.id,
      specifications: {
        areas: [{ amount: '140', unit: 'sqm', basis: 'carpet' }],
        addressVisibility: 'approximate',
        verificationStatus: 'verified',
      },
    }),
  );
  assert.equal(created.response.status, 201);
  assert.equal(
    created.data.specifications.verificationStatus,
    'unverified',
    'Seller cannot self verify',
  );
  const id = randomUUID();
  const draft = await write(
    `/inventory/drafts/${id}`,
    { title: 'Incomplete draft', payload: { title: 'Incomplete draft' } },
    owner,
    'PUT',
  );
  assert.equal(draft.response.status, 200);
  assert.equal(
    (await write(`/inventory/drafts/${id}`, { title: 'Stale draft', payload: {} }, owner, 'PUT'))
      .response.status,
    409,
  );
  assert.equal(
    (await otherBrowser.request(`/inventory/drafts/${id}`, { token: other.accessToken })).status,
    404,
  );
  assert.equal(
    (
      await write(
        `/inventory/drafts/${id}`,
        { title: 'Updated draft', payload: {}, version: 1 },
        owner,
        'PUT',
      )
    ).data.version,
    2,
  );
  const approved = await ctx.adminBrowser.request(`/properties/admin/approve/${created.data.id}`, {
    method: 'PATCH',
    token: ctx.admin.accessToken,
    body: { reason: 'Verified submission details.' },
  });
  assert.equal(approved.status, 200, await approved.clone().text());
  const approvedProperty = (await approved.json()).data;
  const lifecycle = {
    status: 'under_offer',
    reason: 'An offer has been received.',
    expectedUpdatedAt: approvedProperty.updatedAt,
  };
  assert.equal(
    (await write(`/properties/${created.data.id}/lifecycle`, lifecycle, other.accessToken, 'PATCH'))
      .response.status,
    404,
  );
  const changed = await write(
    `/properties/${created.data.id}/lifecycle`,
    lifecycle,
    owner,
    'PATCH',
  );
  assert.equal(changed.response.status, 200);
  assert.equal(changed.data.status, 'under_offer');
  assert.equal(
    (await write(`/properties/${created.data.id}/lifecycle`, lifecycle, owner, 'PATCH')).response
      .status,
    409,
  );
  assert.equal(
    (await ctx.builderBrowser.request(`/media/${image}/content.jpg`)).status,
    404,
    'Under offer media is not publicly leaked',
  );
  const history = await ctx.builderBrowser.request(`/properties/${created.data.id}/history`, {
    token: owner,
  });
  assert.equal(history.status, 200);
  assert.equal((await history.json()).data.length, 3);
  assert.equal(
    (
      await ctx.builderBrowser.request('/properties', {
        method: 'POST',
        token: owner,
        body: input([image], { bedrooms: -1 }),
      })
    ).status,
    400,
  );
});

test('password recovery tokens are single use and revoke existing sessions', async (t) => {
  const ctx = await setup(t);
  const { AuthService } = await import('../dist/auth/auth.service.js');
  const { authFlows, refreshSessions } = await import('../dist/db/schema.js');
  const { tokenHash, opaqueToken } = await import('../dist/auth/crypto.js');
  const service = ctx.fixture.app.get(AuthService);
  const token = opaqueToken();
  await ctx.fixture.db.insert(authFlows).values({
    tokenHash: tokenHash(token, 'password_reset'),
    kind: 'password_reset',
    browserHash: ctx.builder.user.id,
    payload: { userId: ctx.builder.user.id },
    expiresAt: new Date(Date.now() + 60000),
  });
  await service.completeRecovery(token, 'password_reset', 'DifferentStrongPass9');
  await assert.rejects(
    service.completeRecovery(token, 'password_reset', 'AnotherStrongPass9'),
    (error) => error.code === 'UNAUTHENTICATED',
  );
  const sessions = await ctx.fixture.db
    .select()
    .from(refreshSessions)
    .where(eq(refreshSessions.userId, ctx.builder.user.id));
  assert.ok(sessions.every((row) => row.revokedAt));
  assert.equal(
    (
      await ctx.builderBrowser.request('/auth/login', {
        method: 'POST',
        body: { email: ctx.builder.user.email, password: 'StrongPass9' },
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await ctx.builderBrowser.request('/auth/login', {
        method: 'POST',
        body: { email: ctx.builder.user.email, password: 'DifferentStrongPass9' },
      })
    ).status,
    200,
  );
});

test('deleted builders lose public listing media and image covers ignore preceding videos', async (t) => {
  const ctx = await setup(t);
  const video = await ctx.addMedia(ctx.builder.user.id, 'video');
  const image = await ctx.addMedia(ctx.builder.user.id);
  const response = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([video, image]),
  });
  assert.equal(response.status, 201);
  const property = (await response.json()).data;
  await ctx.fixture.db
    .update(properties)
    .set({ status: 'available' })
    .where(eq(properties.id, property.id));
  const search = await ctx.builderBrowser.request('/properties/search?page=1&limit=12');
  const result = (await search.json()).data;
  assert.equal(result.items[0].coverMedia.id, image);
  const range = await ctx.builderBrowser.request(`/media/${image}/content.jpg`, {
    headers: { Range: 'bytes=0-1' },
  });
  assert.equal(range.status, 206);
  assert.equal((await range.arrayBuffer()).byteLength, 2);
  await ctx.fixture.db
    .update(users)
    .set({ deletedAt: new Date() })
    .where(eq(users.id, ctx.builder.user.id));
  assert.equal((await ctx.builderBrowser.request(`/media/${image}/content.jpg`)).status, 404);
  assert.equal((await ctx.builderBrowser.request(`/properties/${property.id}`)).status, 404);
});

test('hosted rate-limit instances share atomic database counters and hash client keys', async (t) => {
  const ctx = await setup(t);
  const { RateLimiter } = await import('../dist/http/rate-limiter.js');
  const { ApiConfig } = await import('../dist/config/config.module.js');
  const { rateLimitBuckets } = await import('../dist/db/schema.js');
  const config = new ApiConfig({
    ...ctx.fixture.settings,
    APP_ENV: 'prod',
    RATE_LIMIT_MAX_REQUESTS: 2,
  });
  const database = ctx.fixture.app.get(
    (await import('../dist/db/database.service.js')).DatabaseService,
  );
  const first = new RateLimiter(config, database);
  const second = new RateLimiter(config, database);
  const decisions = await Promise.all([
    first.consumeShared('192.0.2.1', 'test'),
    second.consumeShared('192.0.2.1', 'test'),
    first.consumeShared('192.0.2.1', 'test'),
  ]);
  assert.equal(decisions.filter((item) => item.allowed).length, 2);
  const rows = await ctx.fixture.db.select().from(rateLimitBuckets);
  assert.equal(rows.length, 1);
  assert.match(rows[0].key, /^[a-f0-9]{64}$/);
  assert.equal(rows[0].count, 2);
});

test('admin MFA enrollment gates later sessions, rejects replay and retains verification through rotation', async (t) => {
  const ctx = await setup(t);
  const { AuthService } = await import('../dist/auth/auth.service.js');
  const { ApiConfig } = await import('../dist/config/config.module.js');
  const { DatabaseService } = await import('../dist/db/database.service.js');
  const { totp } = await import('../dist/auth/totp.js');
  const { randomBytes } = await import('node:crypto');
  const database = ctx.fixture.app.get(DatabaseService);
  const service = new AuthService(
    new ApiConfig({
      ...ctx.fixture.settings,
      MFA_ENCRYPTION_KEY: randomBytes(32).toString('base64url'),
    }),
    database,
  );
  const principal = await service.verify(ctx.admin.accessToken);
  const enrollment = await service.beginMfa(ctx.admin.user.id, principal.sessionId);
  await service.verifyMfa(
    ctx.admin.user.id,
    principal.sessionId,
    totp(enrollment.secret, Math.floor(Date.now() / 30000)),
    true,
  );
  const login = await service.login({ email: ctx.admin.user.email, password: 'StrongPass9' });
  assert.equal(login.user.mfaRequired, true);
  const pending = await service.verify(login.accessToken);
  assert.equal(pending.mfaPending, true);
  assert.equal(
    (await ctx.adminBrowser.request('/properties/admin/stats', { token: login.accessToken }))
      .status,
    403,
    'First factor alone cannot access admin operations',
  );
  await assert.rejects(
    service.verifyMfa(
      ctx.admin.user.id,
      pending.sessionId,
      totp(enrollment.secret, Math.floor(Date.now() / 30000)),
    ),
    (error) => error.code === 'MFA_INVALID',
  );
  // Advance the accepted step in the fixture instead of waiting or relaxing the production clock checks.
  await ctx.fixture.db
    .update(users)
    .set({ mfaLastStep: Math.floor(Date.now() / 30000) - 1 })
    .where(eq(users.id, ctx.admin.user.id));
  await service.verifyMfa(
    ctx.admin.user.id,
    pending.sessionId,
    totp(enrollment.secret, Math.floor(Date.now() / 30000)),
  );
  assert.equal((await service.verify(login.accessToken)).mfaPending, false);
  const refreshed = await service.refresh(login.refreshToken);
  assert.ok(!refreshed.user.mfaRequired);
  assert.equal((await service.verify(refreshed.accessToken)).mfaPending, false);
});

test('publication expiry consistently hides discovery, detail, saved listings and media', async (t) => {
  const ctx = await setup(t);
  const image = await ctx.addMedia(ctx.builder.user.id);
  const response = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([image], { publicationExpiresAt: new Date(Date.now() + 60000).toISOString() }),
  });
  assert.equal(response.status, 201);
  const property = (await response.json()).data;
  await ctx.fixture.db
    .update(properties)
    .set({ status: 'available' })
    .where(eq(properties.id, property.id));
  const saved = await ctx.builderBrowser.request(`/favorites/${property.id}`, {
    method: 'POST',
    token: ctx.builder.accessToken,
  });
  assert.equal(saved.status, 201);
  await ctx.fixture.db
    .update(properties)
    .set({ publicationExpiresAt: new Date(Date.now() - 1000) })
    .where(eq(properties.id, property.id));
  const search = await ctx.builderBrowser.request('/properties/search?page=1&limit=12');
  assert.equal((await search.json()).data.pagination.total, 0);
  assert.equal((await ctx.builderBrowser.request(`/properties/${property.id}`)).status, 404);
  assert.equal((await ctx.builderBrowser.request(`/media/${image}/content.jpg`)).status, 404);
  const favorites = await ctx.builderBrowser.request('/favorites', {
    token: ctx.builder.accessToken,
  });
  assert.equal((await favorites.json()).data[0].unavailable, true);
});

test('edit moderation revalidates typed expiry and keeps the approved version until review', async (t) => {
  const ctx = await setup(t);
  const image = await ctx.addMedia(ctx.builder.user.id);
  const create = await ctx.builderBrowser.request('/properties', {
    method: 'POST',
    token: ctx.builder.accessToken,
    body: input([image]),
  });
  const property = (await create.json()).data;
  await ctx.fixture.db
    .update(properties)
    .set({ status: 'available' })
    .where(eq(properties.id, property.id));
  const expires = new Date(Date.now() + 3600000).toISOString();
  const request = await ctx.builderBrowser.request(`/properties/request-edit/${property.id}`, {
    method: 'PATCH',
    token: ctx.builder.accessToken,
    body: input([image], { publicationExpiresAt: expires }),
  });
  assert.equal(request.status, 201);
  const proposal = (await request.json()).data;
  const before = await ctx.fixture.db
    .select()
    .from(properties)
    .where(eq(properties.id, property.id));
  assert.equal(before[0].publicationExpiresAt, null);
  const approve = await ctx.adminBrowser.request(
    `/properties/admin/approve-edit/${proposal.pendingEditRequestId}`,
    {
      method: 'PATCH',
      token: ctx.admin.accessToken,
      body: { reason: 'Reviewed expiry and inventory details.' },
    },
  );
  assert.equal(approve.status, 200, await approve.clone().text());
  assert.equal((await approve.json()).data.publicationExpiresAt, expires);
  const metadata = await ctx.builderBrowser.request(`/media/${image}/metadata`, {
    method: 'PATCH',
    token: ctx.builder.accessToken,
    body: { caption: 'Unreviewed public change' },
  });
  assert.equal(metadata.status, 409, 'Published media metadata cannot bypass moderation');
});
