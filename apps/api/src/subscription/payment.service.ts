import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, notInArray, sql } from 'drizzle-orm';
import { DatabaseService } from '../db/database.service.js';
import {
  entitlementHistory,
  paymentOrders,
  subscriptionPlans,
  verifiedPaymentEvents,
} from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { SubscriptionService } from './subscription.service.js';
import { PaymentGateway, type ProviderPayment } from './payment.gateway.js';

const TERMINAL = ['applied', 'failed', 'cancelled', 'expired', 'refunded'];
type CheckoutSnapshot = {
  id: string;
  name: string;
  price: string;
  currency: string;
  propertyLimit: number;
  durationDays: number;
  active: boolean;
  createdAt: string;
};

function amountMinor(amount: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) throw new ApiException('BAD_REQUEST');
  const [whole, fraction = ''] = amount.split('.');
  const minor = BigInt(whole!) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (minor <= 0n || minor > BigInt(Number.MAX_SAFE_INTEGER)) throw new ApiException('BAD_REQUEST');
  return Number(minor);
}

@Injectable()
export class PaymentService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(PaymentGateway) private readonly gateway: PaymentGateway,
    @Inject(SubscriptionService) private readonly subscriptions: SubscriptionService,
  ) {}

  private response(row: typeof paymentOrders.$inferSelect) {
    const snapshot = row.planSnapshot as CheckoutSnapshot;
    if (!row.providerOrderId || !this.gateway.keyId)
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return {
      orderId: row.id,
      providerOrderId: row.providerOrderId,
      keyId: this.gateway.keyId,
      amountMinor: amountMinor(row.chargedAmount),
      currency: row.chargedCurrency,
      plan: {
        id: snapshot.id,
        name: snapshot.name,
        propertyLimit: snapshot.propertyLimit,
        durationDays: snapshot.durationDays,
      },
      status: row.status,
    };
  }

  async createOrder(userId: string, planId: string, idempotencyKey: string) {
    if (!this.gateway.keyId) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const payloadHash = createHash('sha256').update(JSON.stringify({ planId })).digest('hex');
    const reservation = await this.database.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('luxora_checkout'), hashtext(${userId}))`,
      );
      const [replay] = await tx
        .select()
        .from(paymentOrders)
        .where(
          and(eq(paymentOrders.userId, userId), eq(paymentOrders.idempotencyKey, idempotencyKey)),
        )
        .for('update')
        .limit(1);
      if (replay) {
        if (replay.idempotencyPayloadHash !== payloadHash) throw new ApiException('CONFLICT');
        return { existing: replay! };
      }
      const [unresolved] = await tx
        .select()
        .from(paymentOrders)
        .where(and(eq(paymentOrders.userId, userId), notInArray(paymentOrders.status, TERMINAL)))
        .orderBy(asc(paymentOrders.createdAt))
        .for('update')
        .limit(1);
      if (unresolved) {
        // A retry with the original key was handled above. A new key cannot create or
        // silently rebind a second charge while any checkout remains unresolved.
        throw new ApiException('CONFLICT');
      }
      const [plan] = await tx
        .select({
          id: subscriptionPlans.id,
          name: subscriptionPlans.name,
          price: subscriptionPlans.price,
          currency: subscriptionPlans.currency,
          propertyLimit: subscriptionPlans.propertyLimit,
          durationDays: sql<number>`ceil(extract(epoch from ${subscriptionPlans.duration}) / 86400)::int`,
          active: subscriptionPlans.active,
          createdAt: subscriptionPlans.createdAt,
        })
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, planId))
        .for('update');
      if (!plan || !plan.active) throw new ApiException('NOT_FOUND');
      const amount = amountMinor(plan.price);
      const allowance = await this.subscriptions.effectiveAllowance(tx, userId);
      if (allowance.planId === plan.id && allowance.expiresAt && allowance.expiresAt > new Date())
        throw new ApiException('CONFLICT');
      const id = randomUUID();
      const receipt = randomUUID();
      const snapshot: CheckoutSnapshot = {
        id: plan.id,
        name: plan.name,
        price: plan.price,
        currency: plan.currency,
        propertyLimit: plan.propertyLimit,
        durationDays: plan.durationDays,
        active: plan.active,
        createdAt: plan.createdAt.toISOString(),
      };
      const [created] = await tx
        .insert(paymentOrders)
        .values({
          id,
          userId,
          planId,
          planSnapshot: snapshot,
          chargedAmount: plan.price,
          chargedCurrency: plan.currency,
          providerReceipt: receipt,
          idempotencyKey,
          idempotencyPayloadHash: payloadHash,
          status: 'creating',
          createdAt: new Date(),
        })
        .returning();
      return { created: created!, receipt, amount };
    });
    if ('existing' in reservation && reservation.existing) {
      if (reservation.existing.providerOrderId)
        return { value: this.response(reservation.existing), replayed: true };
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    }

    try {
      const providerOrder = await this.gateway.createOrder({
        amount: reservation.amount,
        currency: reservation.created.chargedCurrency,
        receipt: reservation.receipt,
      });
      if (
        providerOrder.amount !== reservation.amount ||
        providerOrder.currency !== reservation.created.chargedCurrency ||
        providerOrder.receipt !== reservation.receipt
      ) {
        await this.database.db
          .update(paymentOrders)
          .set({ providerOrderId: providerOrder.id, status: 'mismatch' })
          .where(eq(paymentOrders.id, reservation.created.id));
        throw new ApiException('BAD_GATEWAY');
      }
      const [stored] = await this.database.db
        .update(paymentOrders)
        .set({ providerOrderId: providerOrder.id, status: 'pending' })
        .where(eq(paymentOrders.id, reservation.created.id))
        .returning();
      return { value: this.response(stored!), replayed: false };
    } catch (error) {
      if (error instanceof ApiException) throw error;
      const status = (error as { status?: number }).status;
      await this.database.db
        .update(paymentOrders)
        .set({
          status: status && status >= 400 && status < 500 && status !== 429 ? 'failed' : 'unknown',
        })
        .where(eq(paymentOrders.id, reservation.created.id));
      throw new ApiException('BAD_GATEWAY');
    }
  }

  async unresolved(userId: string) {
    const rows = await this.database.db
      .select()
      .from(paymentOrders)
      .where(and(eq(paymentOrders.userId, userId), notInArray(paymentOrders.status, TERMINAL)))
      .orderBy(asc(paymentOrders.createdAt));
    return rows.map((row) => ({
      orderId: row.id,
      providerOrderId: row.providerOrderId,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      plan: row.planSnapshot,
    }));
  }

  async verify(
    userId: string,
    input: {
      orderId: string;
      razorpayOrderId?: string;
      razorpayPaymentId?: string;
      razorpaySignature?: string;
    },
  ) {
    const [order] = await this.database.db
      .select()
      .from(paymentOrders)
      .where(and(eq(paymentOrders.id, input.orderId), eq(paymentOrders.userId, userId)))
      .limit(1);
    if (!order) throw new ApiException('NOT_FOUND');
    const prior = await this.appliedResult(order.id);
    if (prior) return { ...prior, alreadyApplied: true };
    if (!order.providerOrderId || !this.gateway.keyId)
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    if (input.razorpayOrderId && input.razorpayOrderId !== order.providerOrderId)
      throw new ApiException('CONFLICT');
    let payment: ProviderPayment | undefined;
    if (input.razorpayPaymentId && input.razorpaySignature) {
      if (
        !this.gateway.verifySignature(
          order.providerOrderId,
          input.razorpayPaymentId,
          input.razorpaySignature,
        )
      )
        throw new ApiException('CONFLICT');
      payment = await this.gateway.getPayment(input.razorpayPaymentId);
    } else {
      const payments = await this.gateway.paymentsForOrder(order.providerOrderId);
      payment = payments.find((candidate) => candidate.captured) ?? payments[0];
    }
    if (!payment)
      return { orderId: order.id, status: 'pending' as const, retryable: true as const };
    const providerOrder = await this.gateway.getOrder(order.providerOrderId);
    const exactAmount = amountMinor(order.chargedAmount);
    if (
      providerOrder.id !== order.providerOrderId ||
      providerOrder.amount !== exactAmount ||
      providerOrder.currency !== order.chargedCurrency ||
      payment.orderId !== order.providerOrderId ||
      payment.amount !== exactAmount ||
      payment.currency !== order.chargedCurrency
    ) {
      await this.database.db
        .update(paymentOrders)
        .set({ status: 'mismatch' })
        .where(eq(paymentOrders.id, order.id));
      throw new ApiException('CONFLICT');
    }
    if (!payment.captured || payment.status !== 'captured') {
      if (payment.status === 'failed') {
        await this.database.db
          .update(paymentOrders)
          .set({ status: 'failed' })
          .where(eq(paymentOrders.id, order.id));
        throw new ApiException('CONFLICT');
      }
      return { orderId: order.id, status: 'pending' as const, retryable: true as const };
    }
    if (providerOrder.status !== 'paid')
      return { orderId: order.id, status: 'pending' as const, retryable: true as const };
    return this.applyCaptured(order.id, userId, payment);
  }

  private async appliedResult(orderId: string) {
    const [row] = await this.database.db
      .select({
        orderId: entitlementHistory.sourceOrderId,
        planId: entitlementHistory.planId,
        propertyLimit: subscriptionPlans.propertyLimit,
        startedAt: entitlementHistory.startedAt,
        snapshot: paymentOrders.planSnapshot,
      })
      .from(entitlementHistory)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, entitlementHistory.planId))
      .innerJoin(paymentOrders, eq(paymentOrders.id, entitlementHistory.sourceOrderId))
      .where(eq(entitlementHistory.sourceOrderId, orderId))
      .limit(1);
    if (!row) return null;
    const snapshot = row.snapshot as CheckoutSnapshot;
    return {
      orderId: row.orderId,
      status: 'applied' as const,
      alreadyApplied: false,
      subscription: {
        planId: row.planId,
        propertyLimit: row.propertyLimit,
        expiresAt: new Date(
          row.startedAt.getTime() + snapshot.durationDays * 86_400_000,
        ).toISOString(),
      },
    };
  }

  private async applyCaptured(orderId: string, userId: string, payment: ProviderPayment) {
    return this.database.transaction(async (tx) => {
      await tx.execute(
        sql`select pg_advisory_xact_lock(hashtext('luxora_checkout'), hashtext(${userId}))`,
      );
      const [order] = await tx
        .select()
        .from(paymentOrders)
        .where(eq(paymentOrders.id, orderId))
        .for('update');
      if (!order || order.userId !== userId) throw new ApiException('NOT_FOUND');
      const existing = await this.appliedResult(orderId);
      if (existing) return { ...existing, alreadyApplied: true };
      const [plan] = await tx
        .select({ propertyLimit: subscriptionPlans.propertyLimit })
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, order.planId));
      if (!plan) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      const eventId = randomUUID();
      const now = new Date();
      const [event] = await tx
        .insert(verifiedPaymentEvents)
        .values({
          id: eventId,
          orderId,
          provider: 'razorpay',
          providerEventId: `payment:${payment.id}`,
          providerPaymentId: payment.id,
          eventType: 'server_verified_capture',
          successful: true,
          receivedAt: now,
          verifiedAt: now,
        })
        .onConflictDoNothing()
        .returning();
      let verifiedEvent = event;
      if (!verifiedEvent) {
        const [prior] = await tx
          .select()
          .from(verifiedPaymentEvents)
          .where(
            and(
              eq(verifiedPaymentEvents.provider, 'razorpay'),
              eq(verifiedPaymentEvents.providerEventId, `payment:${payment.id}`),
            ),
          )
          .limit(1);
        if (!prior || prior.orderId !== orderId || !prior.successful)
          throw new ApiException('CONFLICT');
        verifiedEvent = prior;
      }
      await tx
        .update(entitlementHistory)
        .set({ endedAt: now, status: 'replaced' })
        .where(
          and(
            eq(entitlementHistory.userId, userId),
            eq(entitlementHistory.status, 'active'),
            sql`${entitlementHistory.endedAt} is null`,
          ),
        );
      await tx.insert(entitlementHistory).values({
        id: randomUUID(),
        userId,
        planId: order.planId,
        sourceOrderId: order.id,
        sourceEventId: verifiedEvent.id,
        sourceEventSuccessful: true,
        startedAt: now,
        endedAt: null,
        status: 'active',
      });
      await tx
        .update(paymentOrders)
        .set({ status: 'applied' })
        .where(eq(paymentOrders.id, order.id));
      const snapshot = order.planSnapshot as CheckoutSnapshot;
      return {
        orderId: order.id,
        status: 'applied' as const,
        alreadyApplied: false,
        subscription: {
          planId: order.planId,
          propertyLimit: plan.propertyLimit,
          expiresAt: new Date(now.getTime() + snapshot.durationDays * 86_400_000).toISOString(),
        },
      };
    });
  }

  async directUpgradeDisabled() {
    throw new ApiException('DIRECT_UPGRADE_DISABLED');
  }
}
