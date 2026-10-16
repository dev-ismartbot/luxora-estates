import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { startAuthFixture } from './auth-fixture.mjs';
import { PaymentService } from '../dist/subscription/payment.service.js';
import { SubscriptionService } from '../dist/subscription/subscription.service.js';
import {
  entitlementHistory,
  paymentOrders,
  subscriptionPlans,
  systemSettings,
  verifiedPaymentEvents,
} from '../dist/db/schema.js';

function browser(base) {
  const cookies = new Map();
  let csrf;
  async function request(path, { method = 'GET', body, token, headers: extraHeaders = {} } = {}) {
    const headers = {
      Origin: 'http://localhost:3000',
      Cookie: [...cookies].map(([name, value]) => `${name}=${value}`).join('; '),
      ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...extraHeaders,
    };
    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    for (const cookie of response.headers.getSetCookie()) {
      const [pair] = cookie.split(';');
      const [name, value] = pair.split('=');
      if (value) cookies.set(name, value);
      else cookies.delete(name);
    }
    return response;
  }
  return {
    request,
    async register() {
      const csrfResponse = await request('/auth/csrf');
      csrf = (await csrfResponse.json()).data.csrfToken;
      const response = await request('/auth/register', {
        method: 'POST',
        body: {
          name: `Payment Test ${randomUUID()}`,
          email: `${randomUUID()}@example.com`,
          password: 'StrongPass9',
          role: 'builder',
        },
      });
      assert.equal(response.status, 201, await response.clone().text());
      return (await response.json()).data;
    },
  };
}

async function context(t) {
  const fixture = await startAuthFixture();
  t.after(fixture.close);
  const client = browser(fixture.base);
  const owner = await client.register();
  await fixture.db
    .insert(systemSettings)
    .values({ key: 'FREE_PROPERTY_LIMIT', value: 1, createdAt: new Date() });
  const providerOrders = new Map();
  const gateway = {
    keyId: 'rzp_test_fixture',
    async createOrder(input) {
      const id = `order_${randomUUID()}`;
      const payment = {
        id: `pay_${randomUUID()}`,
        orderId: id,
        amount: input.amount,
        currency: input.currency,
        status: 'authorized',
        captured: false,
      };
      providerOrders.set(id, { ...input, id, payment });
      return { id, ...input };
    },
    async getOrder(id) {
      const order = providerOrders.get(id);
      return { id, ...order, status: order.payment.captured ? 'paid' : 'attempted' };
    },
    async getPayment(id) {
      for (const order of providerOrders.values())
        if (order.payment.id === id) return order.payment;
      throw new Error('missing mock payment');
    },
    async paymentsForOrder(id) {
      return [providerOrders.get(id).payment];
    },
    verifySignature(_orderId, _paymentId, signature) {
      return signature === 'a'.repeat(64);
    },
  };
  const database = { db: fixture.db, transaction: (work) => fixture.db.transaction(work) };
  const service = new PaymentService(database, gateway, new SubscriptionService(database));
  async function addPlan(name, price = '10.00') {
    const id = randomUUID();
    await fixture.db.insert(subscriptionPlans).values({
      id,
      name,
      price,
      currency: 'INR',
      propertyLimit: 3,
      duration: '30 days',
      active: true,
      createdAt: new Date(),
    });
    return id;
  }
  return { fixture, client, owner, service, gateway, providerOrders, addPlan };
}

test('payment routes require an account, expose only caller recovery, and retire direct upgrade', async (t) => {
  const ctx = await context(t);
  const planId = await ctx.addPlan('Route plan');
  assert.equal(
    (
      await ctx.client.request('/subscription/create-order', {
        method: 'POST',
        body: { planId },
        headers: { 'Idempotency-Key': 'a'.repeat(20) },
      })
    ).status,
    401,
  );
  const disabled = await ctx.client.request('/subscription/upgrade', {
    method: 'POST',
    token: ctx.owner.accessToken,
    body: {},
  });
  assert.equal(disabled.status, 410);
  const noProvider = await ctx.client.request('/subscription/create-order', {
    method: 'POST',
    token: ctx.owner.accessToken,
    body: { planId },
    headers: { 'Idempotency-Key': 'b'.repeat(20) },
  });
  assert.equal(noProvider.status, 503);
});

test('checkout idempotency, immutable charge, verification recovery and exactly-once entitlement', async (t) => {
  const ctx = await context(t);
  const planId = await ctx.addPlan('Snapshot payment');
  const key = 'checkout-key-123456789';
  const first = await ctx.service.createOrder(ctx.owner.user.id, planId, key);
  assert.equal(first.replayed, false);
  assert.equal(first.value.amountMinor, 1000);
  assert.equal((await ctx.service.createOrder(ctx.owner.user.id, planId, key)).replayed, true);
  assert.equal(ctx.providerOrders.size, 1);
  await assert.rejects(
    ctx.service.createOrder(ctx.owner.user.id, planId, `${key}-different`),
    (error) => error.code === 'CONFLICT',
  );

  const another = await ctx.addPlan('Replacement');
  await assert.rejects(
    ctx.service.createOrder(ctx.owner.user.id, another, 'another-key-123456789'),
    (error) => error.code === 'CONFLICT',
  );
  const providerOrder = ctx.providerOrders.get(first.value.providerOrderId);
  const foreign = await ctx.client.register();
  await assert.rejects(
    ctx.service.verify(foreign.user.id, { orderId: first.value.orderId }),
    (error) => error.code === 'NOT_FOUND',
  );

  await ctx.fixture.db
    .update(subscriptionPlans)
    .set({ price: '99.00', duration: '1 day' })
    .where(eq(subscriptionPlans.id, planId));
  const pending = await ctx.service.verify(ctx.owner.user.id, { orderId: first.value.orderId });
  assert.deepEqual(pending, { orderId: first.value.orderId, status: 'pending', retryable: true });
  providerOrder.payment.status = 'captured';
  providerOrder.payment.captured = true;
  const verifiedAt = Date.now();
  const applied = await ctx.service.verify(ctx.owner.user.id, {
    orderId: first.value.orderId,
    razorpayOrderId: first.value.providerOrderId,
    razorpayPaymentId: providerOrder.payment.id,
    razorpaySignature: 'a'.repeat(64),
  });
  assert.equal(applied.status, 'applied');
  assert.equal(applied.alreadyApplied, false);
  assert.equal(applied.subscription.propertyLimit, 3);
  assert.ok(new Date(applied.subscription.expiresAt).getTime() - verifiedAt >= 30 * 86_400_000);
  assert.ok(
    new Date(applied.subscription.expiresAt).getTime() - verifiedAt < 30 * 86_400_000 + 5000,
  );
  const replay = await ctx.service.verify(ctx.owner.user.id, { orderId: first.value.orderId });
  assert.equal(replay.alreadyApplied, true);
  assert.equal((await ctx.fixture.db.select().from(entitlementHistory)).length, 1);
  assert.equal((await ctx.fixture.db.select().from(verifiedPaymentEvents)).length, 1);

  const recoveryPlan = await ctx.addPlan('Database recovery');
  const recoveryOrder = await ctx.service.createOrder(
    ctx.owner.user.id,
    recoveryPlan,
    'database-failure-123456',
  );
  const recoveryProvider = ctx.providerOrders.get(recoveryOrder.value.providerOrderId);
  recoveryProvider.payment.status = 'captured';
  recoveryProvider.payment.captured = true;
  await ctx.fixture.pool.query(
    `CREATE FUNCTION payment_test_reject_entitlement() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'test database failure'; END; $$`,
  );
  await ctx.fixture.pool.query(
    `CREATE TRIGGER payment_test_reject_entitlement BEFORE INSERT ON entitlement_history FOR EACH ROW EXECUTE FUNCTION payment_test_reject_entitlement()`,
  );
  await assert.rejects(
    ctx.service.verify(ctx.owner.user.id, { orderId: recoveryOrder.value.orderId }),
  );
  await ctx.fixture.pool.query(
    'DROP TRIGGER payment_test_reject_entitlement ON entitlement_history',
  );
  await ctx.fixture.pool.query('DROP FUNCTION payment_test_reject_entitlement()');
  const rolledBackEvents = await ctx.fixture.db.select().from(verifiedPaymentEvents);
  assert.equal(
    rolledBackEvents.length,
    1,
    'provider evidence and entitlement application roll back together',
  );
  const retried = await ctx.service.verify(ctx.owner.user.id, {
    orderId: recoveryOrder.value.orderId,
  });
  assert.equal(retried.status, 'applied');
  assert.equal((await ctx.fixture.db.select().from(entitlementHistory)).length, 2);
});

test('zero-price plans and ambiguous provider creation cannot create a second charge', async (t) => {
  const ctx = await context(t);
  const free = await ctx.addPlan('Zero price', '0');
  await assert.rejects(
    ctx.service.createOrder(ctx.owner.user.id, free, 'zero-price-123456789'),
    (error) => error.code === 'BAD_REQUEST',
  );
  const plan = await ctx.addPlan('Unknown provider');
  const original = ctx.gateway.createOrder.bind(ctx.gateway);
  ctx.gateway.createOrder = async () => {
    throw new Error('simulated timeout');
  };
  await assert.rejects(
    ctx.service.createOrder(ctx.owner.user.id, plan, 'unknown-order-123456789'),
    (error) => error.code === 'BAD_GATEWAY',
  );
  const rows = await ctx.fixture.db.select().from(paymentOrders);
  assert.equal(rows[0].status, 'unknown');
  await assert.rejects(
    ctx.service.createOrder(ctx.owner.user.id, plan, 'retry-order-123456789'),
    (error) => error.code === 'CONFLICT',
  );
  ctx.gateway.createOrder = original;
});

test('failed or mismatched replacement payment keeps the previous entitlement', async (t) => {
  const ctx = await context(t);
  const firstPlan = await ctx.addPlan('Current plan');
  const firstOrder = await ctx.service.createOrder(
    ctx.owner.user.id,
    firstPlan,
    'current-plan-123456789',
  );
  const firstProvider = ctx.providerOrders.get(firstOrder.value.providerOrderId);
  firstProvider.payment.status = 'captured';
  firstProvider.payment.captured = true;
  await ctx.service.verify(ctx.owner.user.id, { orderId: firstOrder.value.orderId });

  const failedReplacement = await ctx.addPlan('Failed replacement');
  const failedOrder = await ctx.service.createOrder(
    ctx.owner.user.id,
    failedReplacement,
    'failed-plan-123456789',
  );
  const failedProvider = ctx.providerOrders.get(failedOrder.value.providerOrderId);
  failedProvider.payment.status = 'failed';
  await assert.rejects(
    ctx.service.verify(ctx.owner.user.id, { orderId: failedOrder.value.orderId }),
    (error) => error.code === 'CONFLICT',
  );
  const active = await ctx.fixture.db
    .select()
    .from(entitlementHistory)
    .where(eq(entitlementHistory.status, 'active'));
  assert.equal(active.length, 1);
  assert.equal(active[0].planId, firstPlan);

  const replacement = await ctx.addPlan('Mismatched replacement');
  const secondOrder = await ctx.service.createOrder(
    ctx.owner.user.id,
    replacement,
    'mismatch-plan-123456789',
  );
  const secondProvider = ctx.providerOrders.get(secondOrder.value.providerOrderId);
  secondProvider.payment.amount += 1;
  await assert.rejects(
    ctx.service.verify(ctx.owner.user.id, { orderId: secondOrder.value.orderId }),
    (error) => error.code === 'CONFLICT',
  );
  const mismatched = await ctx.fixture.db
    .select()
    .from(paymentOrders)
    .where(eq(paymentOrders.id, secondOrder.value.orderId));
  assert.equal(mismatched[0].status, 'mismatch');
  const stillActive = await ctx.fixture.db
    .select()
    .from(entitlementHistory)
    .where(eq(entitlementHistory.status, 'active'));
  assert.equal(stillActive.length, 1);
});
