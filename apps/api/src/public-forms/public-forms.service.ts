import { createHash, randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { AppointmentInput, EnquiryInput, NewsletterInput } from '@luxora/contracts';
import { DatabaseService, type DatabaseTransaction } from '../db/database.service.js';
import {
  appointments,
  enquiries,
  newsletterSubscriptions,
  properties,
  publicFormIdempotency,
  users,
} from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';
import { NewsletterService } from './newsletter.service.js';

type FormType = 'enquiry' | 'appointment' | 'newsletter';
type ReceiptRow = { id: string; createdAt: Date };

function canonicalHash(payload: object) {
  const canonical = Object.fromEntries(
    Object.entries(payload)
      .filter(([, value]) => value !== undefined)
      .sort(([left], [right]) => left.localeCompare(right)),
  );
  return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
}

function isUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const candidate = error as { code?: unknown; cause?: unknown };
  return candidate.code === '23505' || isUniqueViolation(candidate.cause);
}

function receipt(row: ReceiptRow) {
  return { id: row.id, status: 'received' as const, createdAt: row.createdAt.toISOString() };
}

@Injectable()
export class PublicFormsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(NewsletterService) private readonly newsletter: NewsletterService,
  ) {}

  private async findReceipt(tx: DatabaseTransaction, formType: FormType, id: string) {
    const table =
      formType === 'enquiry'
        ? enquiries
        : formType === 'appointment'
          ? appointments
          : newsletterSubscriptions;
    const [row] = await tx
      .select({ id: table.id, createdAt: table.createdAt })
      .from(table)
      .where(eq(table.id, id));
    return row;
  }

  private async replay(
    tx: DatabaseTransaction,
    formType: FormType,
    key: string,
    payloadHash: string,
  ) {
    const [prior] = await tx
      .select()
      .from(publicFormIdempotency)
      .where(
        and(
          eq(publicFormIdempotency.formType, formType),
          eq(publicFormIdempotency.idempotencyKey, key),
        ),
      );
    if (!prior) return null;
    if (prior.payloadHash !== payloadHash) throw new ApiException('CONFLICT');
    if (formType === 'newsletter')
      return { value: { success: true as const }, status: prior.responseStatus };
    const row = await this.findReceipt(tx, formType, prior.responseId);
    if (!row) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return { value: receipt(row), status: prior.responseStatus };
  }

  private async remember(
    tx: DatabaseTransaction,
    formType: FormType,
    key: string,
    payloadHash: string,
    responseId: string,
    responseStatus: number,
  ) {
    await tx.insert(publicFormIdempotency).values({
      id: randomUUID(),
      formType,
      idempotencyKey: key,
      payloadHash,
      responseId,
      responseStatus,
      createdAt: new Date(),
    });
  }

  private async assertAvailableProperty(tx: DatabaseTransaction, propertyId: string) {
    const [row] = await tx
      .select({ id: properties.id })
      .from(properties)
      .innerJoin(users, eq(users.id, properties.ownerId))
      .where(
        and(
          eq(properties.id, propertyId),
          eq(properties.status, 'available'),
          sql`(${properties.publicationExpiresAt} is null or ${properties.publicationExpiresAt}>now())`,
          isNull(properties.deletedAt),
          eq(users.role, 'builder'),
          isNull(users.deletedAt),
        ),
      )
      .for('share');
    if (!row) throw new ApiException('NOT_FOUND');
  }

  async createEnquiry(input: EnquiryInput, key: string) {
    const payloadHash = canonicalHash(input);
    try {
      return await this.database.transaction(async (tx) => {
        const replayed = await this.replay(tx, 'enquiry', key, payloadHash);
        if (replayed) return replayed;
        await this.assertAvailableProperty(tx, input.propertyId);
        const [row] = await tx
          .insert(enquiries)
          .values({
            id: randomUUID(),
            ...input,
            message: input.message ?? null,
            idempotencyKey: key,
          })
          .returning({ id: enquiries.id, createdAt: enquiries.createdAt });
        if (!row) throw new ApiException('DEPENDENCY_UNAVAILABLE');
        await this.remember(tx, 'enquiry', key, payloadHash, row.id, 201);
        return { value: receipt(row), status: 201 };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return this.resolveEnquiryRace(input, key, payloadHash);
    }
  }

  private async resolveEnquiryRace(input: EnquiryInput, key: string, payloadHash: string) {
    return this.database.transaction(async (tx) => {
      const replayed = await this.replay(tx, 'enquiry', key, payloadHash);
      if (replayed) return replayed;
      const [row] = await tx.select().from(enquiries).where(eq(enquiries.idempotencyKey, key));
      if (!row) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      if (
        row.propertyId !== input.propertyId ||
        row.name !== input.name ||
        row.phone !== input.phone ||
        row.email !== input.email ||
        row.preferredDate !== input.preferredDate ||
        row.message !== (input.message ?? null)
      )
        throw new ApiException('CONFLICT');
      await this.remember(tx, 'enquiry', key, payloadHash, row.id, 201);
      return { value: receipt(row), status: 201 };
    });
  }

  async createAppointment(input: AppointmentInput, key: string) {
    const payloadHash = canonicalHash(input);
    try {
      return await this.database.transaction(async (tx) => {
        const replayed = await this.replay(tx, 'appointment', key, payloadHash);
        if (replayed) return replayed;
        if (input.date < new Date().toISOString().slice(0, 10))
          throw new ApiException('VALIDATION_FAILED');
        await this.assertAvailableProperty(tx, input.propertyId);
        const [row] = await tx
          .insert(appointments)
          .values({
            id: randomUUID(),
            ...input,
            time: input.time ?? null,
            email: input.email ?? null,
            idempotencyKey: key,
          })
          .returning({ id: appointments.id, createdAt: appointments.createdAt });
        if (!row) throw new ApiException('DEPENDENCY_UNAVAILABLE');
        await this.remember(tx, 'appointment', key, payloadHash, row.id, 201);
        return { value: receipt(row), status: 201 };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      return this.resolveAppointmentRace(input, key, payloadHash);
    }
  }

  private async resolveAppointmentRace(input: AppointmentInput, key: string, payloadHash: string) {
    return this.database.transaction(async (tx) => {
      const replayed = await this.replay(tx, 'appointment', key, payloadHash);
      if (replayed) return replayed;
      const [row] = await tx
        .select()
        .from(appointments)
        .where(eq(appointments.idempotencyKey, key));
      if (!row) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      if (
        row.propertyId !== input.propertyId ||
        row.visitType !== input.visitType ||
        row.date !== input.date ||
        row.time !== (input.time ?? null) ||
        row.name !== input.name ||
        row.phone !== input.phone ||
        row.email !== (input.email ?? null) ||
        row.notes !== (input.notes ?? null)
      )
        throw new ApiException('CONFLICT');
      await this.remember(tx, 'appointment', key, payloadHash, row.id, 201);
      return { value: receipt(row), status: 201 };
    });
  }

  async subscribe(input: NewsletterInput, key: string) {
    const payloadHash = canonicalHash(input);
    try {
      const saved = await this.database.transaction(async (tx) => {
        const replayed = await this.replay(tx, 'newsletter', key, payloadHash);
        if (replayed) return replayed;
        const [existing] = await tx
          .select({ id: newsletterSubscriptions.id })
          .from(newsletterSubscriptions)
          .where(eq(newsletterSubscriptions.email, input.email));
        let responseId = existing?.id;
        let status = 200;
        if (!responseId) {
          const [created] = await tx
            .insert(newsletterSubscriptions)
            .values({
              id: randomUUID(),
              email: input.email,
              idempotencyKey: key,
              confirmationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
            })
            .returning({ id: newsletterSubscriptions.id });
          if (!created) throw new ApiException('DEPENDENCY_UNAVAILABLE');
          responseId = created.id;
          status = 201;
        }
        await this.remember(tx, 'newsletter', key, payloadHash, responseId, status);
        return { value: { success: true as const }, status };
      });
      await this.newsletter.startSubscription(input.email, key);
      return saved;
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const resolved = await this.resolveNewsletterRace(input, key, payloadHash);
      await this.newsletter.startSubscription(input.email, key);
      return resolved;
    }
  }

  private async resolveNewsletterRace(input: NewsletterInput, key: string, payloadHash: string) {
    return this.database.transaction(async (tx) => {
      const replayed = await this.replay(tx, 'newsletter', key, payloadHash);
      if (replayed) return replayed;
      const [existing] = await tx
        .select({ id: newsletterSubscriptions.id })
        .from(newsletterSubscriptions)
        .where(eq(newsletterSubscriptions.email, input.email));
      if (existing) {
        await this.remember(tx, 'newsletter', key, payloadHash, existing.id, 200);
        return { value: { success: true as const }, status: 200 };
      }
      const [row] = await tx
        .select({
          id: newsletterSubscriptions.id,
          idempotencyKey: newsletterSubscriptions.idempotencyKey,
        })
        .from(newsletterSubscriptions)
        .where(eq(newsletterSubscriptions.idempotencyKey, key));
      if (row) throw new ApiException('CONFLICT');
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    });
  }
}
