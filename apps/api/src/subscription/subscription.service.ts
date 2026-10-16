import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, asc, eq, notInArray, sql } from 'drizzle-orm';
import type { PlanCreate, PlanPatch } from '@luxora/contracts';
import { DatabaseService, type DatabaseTransaction } from '../db/database.service.js';
import {
  entitlementHistory,
  paymentOrders,
  properties,
  subscriptionPlans,
  systemSettings,
} from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';

const TERMINAL_ORDER_STATES = ['applied', 'failed', 'cancelled', 'expired', 'refunded'];
const planSelect = {
  id: subscriptionPlans.id,
  name: subscriptionPlans.name,
  price: subscriptionPlans.price,
  currency: subscriptionPlans.currency,
  propertyLimit: subscriptionPlans.propertyLimit,
  durationDays: sql<number>`ceil(extract(epoch from ${subscriptionPlans.duration}) / 86400)::int`,
  active: subscriptionPlans.active,
};

function purchasedDurationDays(snapshot: Record<string, unknown>, currentDays: number): number {
  const value = snapshot.durationDays ?? snapshot.duration;
  if (value === undefined) return currentDays;
  const numeric = Number(value);
  if (Number.isSafeInteger(numeric) && numeric > 0) return numeric;
  if (typeof value === 'string') {
    const days = /^(\d+)\s+days?$/.exec(value.trim());
    if (days) return Number(days[1]);
  }
  if (value && typeof value === 'object') {
    const days = Number((value as Record<string, unknown>).days);
    if (Number.isSafeInteger(days) && days > 0) return days;
  }
  return NaN;
}

@Injectable()
export class SubscriptionService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async activePlans() {
    return this.database.db
      .select(planSelect)
      .from(subscriptionPlans)
      .where(eq(subscriptionPlans.active, true))
      .orderBy(asc(subscriptionPlans.price), asc(subscriptionPlans.name));
  }

  async adminPlans() {
    return this.database.db
      .select(planSelect)
      .from(subscriptionPlans)
      .orderBy(asc(subscriptionPlans.name));
  }

  async settings() {
    const [row] = await this.database.db
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'FREE_PROPERTY_LIMIT'))
      .limit(1);
    const raw = row?.value;
    const value =
      typeof raw === 'number'
        ? raw
        : typeof raw === 'string' && /^\d+$/.test(raw)
          ? Number(raw)
          : null;
    return { freePropertyLimit: Number.isSafeInteger(value) && value! >= 0 ? value : null };
  }

  async updateSettings(input: number) {
    await this.database.db
      .insert(systemSettings)
      .values({ key: 'FREE_PROPERTY_LIMIT', value: input, createdAt: new Date() })
      .onConflictDoUpdate({ target: systemSettings.key, set: { value: input } });
    return this.settings();
  }

  private async assertNameAvailable(tx: DatabaseTransaction, name: string, exceptId?: string) {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext('luxora_subscription_plan_name'))`);
    const [existing] = await tx
      .select({ id: subscriptionPlans.id })
      .from(subscriptionPlans)
      .where(
        and(
          sql`lower(btrim(${subscriptionPlans.name})) = lower(btrim(${name}))`,
          exceptId ? sql`${subscriptionPlans.id} <> ${exceptId}` : sql`true`,
        ),
      )
      .limit(1);
    if (existing) throw new ApiException('CONFLICT');
  }

  async createPlan(input: PlanCreate) {
    return this.database.transaction(async (tx) => {
      await this.assertNameAvailable(tx, input.name);
      const [row] = await tx
        .insert(subscriptionPlans)
        .values({
          id: randomUUID(),
          name: input.name,
          price: input.price,
          currency: input.currency,
          propertyLimit: input.propertyLimit,
          duration: `${input.durationDays} days`,
          active: input.active,
          createdAt: new Date(),
        })
        .returning({ id: subscriptionPlans.id });
      const [created] = await tx
        .select(planSelect)
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, row!.id));
      return created!;
    });
  }

  async updatePlan(id: string, input: PlanPatch) {
    return this.database.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, id))
        .for('update');
      if (!current) throw new ApiException('NOT_FOUND');
      if (input.name !== undefined) await this.assertNameAvailable(tx, input.name, id);
      await tx
        .update(subscriptionPlans)
        .set({
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.price !== undefined ? { price: input.price } : {}),
          ...(input.currency !== undefined ? { currency: input.currency } : {}),
          ...(input.propertyLimit !== undefined ? { propertyLimit: input.propertyLimit } : {}),
          ...(input.durationDays !== undefined ? { duration: `${input.durationDays} days` } : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
        })
        .where(eq(subscriptionPlans.id, id));
      const [updated] = await tx
        .select(planSelect)
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, id));
      return updated!;
    });
  }

  async deletePlan(id: string) {
    await this.database.transaction(async (tx) => {
      const [plan] = await tx
        .select()
        .from(subscriptionPlans)
        .where(eq(subscriptionPlans.id, id))
        .for('update');
      if (!plan) throw new ApiException('NOT_FOUND');
      const [setting] = await tx
        .select({ value: systemSettings.value })
        .from(systemSettings)
        .where(eq(systemSettings.key, 'FREE_PROPERTY_LIMIT'))
        .limit(1);
      const rawLimit = setting?.value;
      const freeLimit =
        typeof rawLimit === 'number'
          ? rawLimit
          : typeof rawLimit === 'string' && /^\d+$/.test(rawLimit)
            ? Number(rawLimit)
            : NaN;
      if (!Number.isSafeInteger(freeLimit) || freeLimit < 0)
        throw new ApiException('DEPENDENCY_UNAVAILABLE');
      const [unsettled] = await tx
        .select({ id: paymentOrders.id })
        .from(paymentOrders)
        .where(
          and(
            eq(paymentOrders.planId, id),
            notInArray(paymentOrders.status, TERMINAL_ORDER_STATES),
          ),
        )
        .limit(1);
      if (unsettled) throw new ApiException('CONFLICT');
      const now = new Date();
      await tx
        .update(entitlementHistory)
        .set({ status: 'plan_deleted', endedAt: now })
        .where(
          and(
            eq(entitlementHistory.planId, id),
            eq(entitlementHistory.status, 'active'),
            sql`${entitlementHistory.endedAt} is null`,
          ),
        );
      // Restrictive references retain the stable plan row and purchase history.
      await tx.update(subscriptionPlans).set({ active: false }).where(eq(subscriptionPlans.id, id));
    });
  }

  async effectiveAllowance(tx: DatabaseTransaction, userId: string) {
    const [paid] = await tx
      .select({
        planId: subscriptionPlans.id,
        planName: subscriptionPlans.name,
        limit: subscriptionPlans.propertyLimit,
        startedAt: entitlementHistory.startedAt,
        snapshot: paymentOrders.planSnapshot,
        currentDays: sql<number>`ceil(extract(epoch from ${subscriptionPlans.duration}) / 86400)::int`,
      })
      .from(entitlementHistory)
      .innerJoin(subscriptionPlans, eq(subscriptionPlans.id, entitlementHistory.planId))
      .innerJoin(paymentOrders, eq(paymentOrders.id, entitlementHistory.sourceOrderId))
      .where(
        and(
          eq(entitlementHistory.userId, userId),
          eq(entitlementHistory.status, 'active'),
          sql`${entitlementHistory.endedAt} is null`,
          sql`${entitlementHistory.startedAt} <= now()`,
        ),
      )
      .orderBy(sql`${entitlementHistory.startedAt} desc`)
      .limit(1);
    if (paid) {
      const duration = purchasedDurationDays(paid.snapshot, paid.currentDays);
      if (
        !Number.isSafeInteger(paid.limit) ||
        paid.limit < 0 ||
        !Number.isSafeInteger(duration) ||
        duration < 1
      )
        throw new ApiException('DEPENDENCY_UNAVAILABLE');
      const expiresAt = new Date(paid.startedAt.getTime() + duration * 86_400_000);
      if (expiresAt.getTime() > Date.now())
        return { limit: paid.limit, planId: paid.planId, planName: paid.planName, expiresAt };
    }
    const [setting] = await tx
      .select({ value: systemSettings.value })
      .from(systemSettings)
      .where(eq(systemSettings.key, 'FREE_PROPERTY_LIMIT'))
      .limit(1);
    const raw = setting?.value;
    const limit =
      typeof raw === 'number'
        ? raw
        : typeof raw === 'string' && /^\d+$/.test(raw)
          ? Number(raw)
          : NaN;
    if (!Number.isSafeInteger(limit) || limit < 0) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return { limit, planId: null, planName: 'Free access', expiresAt: null };
  }

  async profileAllowance(userId: string) {
    return this.database.transaction(async (tx) => {
      try {
        const access = await this.effectiveAllowance(tx, userId);
        const [usage] = await tx
          .select({ used: sql<number>`count(*)::int` })
          .from(properties)
          .where(and(eq(properties.ownerId, userId), sql`${properties.deletedAt} is null`));
        const used = Number(usage?.used ?? 0);
        return {
          ...access,
          expiresAt: access.expiresAt?.toISOString() ?? null,
          used,
          remaining: Math.max(0, access.limit - used),
          configured: true,
        };
      } catch (error) {
        if (!(error instanceof ApiException) || error.code !== 'DEPENDENCY_UNAVAILABLE')
          throw error;
        const [usage] = await tx
          .select({ used: sql<number>`count(*)::int` })
          .from(properties)
          .where(and(eq(properties.ownerId, userId), sql`${properties.deletedAt} is null`));
        return {
          limit: null,
          planId: null,
          planName: null,
          expiresAt: null,
          used: Number(usage?.used ?? 0),
          remaining: null,
          configured: false,
        };
      }
    });
  }
}
