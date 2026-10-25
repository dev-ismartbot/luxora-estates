import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { and, count, desc, eq, ilike, inArray, isNull, lt, or } from 'drizzle-orm';
import type { NewsletterCampaignInput } from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';
import { DatabaseService } from '../db/database.service.js';
import { newsletterCampaigns, newsletterSubscriptions, users } from '../db/schema.js';
import { ApiException } from '../http/api-exception.js';

const PAGE_LIMIT = 100;
const CAMPAIGN_LIMIT = 500;
const CONFIRMATION_LIFETIME_MS = 24 * 60 * 60 * 1000;

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!,
  );
}

@Injectable()
export class NewsletterService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(ApiConfig) private readonly config: ApiConfig,
  ) {}

  private secret() {
    const secret = this.config.values.JWT_SECRET;
    if (!secret) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    return secret;
  }

  private signature(payload: string) {
    return createHmac('sha256', this.secret()).update(payload).digest('base64url');
  }

  private token(kind: 'confirm' | 'unsubscribe', id: string, expiresAt?: Date) {
    const payload = kind === 'confirm' ? `${id}.${Math.floor(expiresAt!.getTime() / 1000)}` : id;
    return `${payload}.${this.signature(`newsletter:${kind}:${payload}`)}`;
  }

  private parseToken(token: string, kind: 'confirm' | 'unsubscribe') {
    const parts = token.split('.');
    const expectedLength = kind === 'confirm' ? 3 : 2;
    if (parts.length !== expectedLength || !/^[0-9a-f-]{36}$/i.test(parts[0]!))
      throw new ApiException('BAD_REQUEST');
    const payload = parts.slice(0, -1).join('.');
    const expected = Buffer.from(this.signature(`newsletter:${kind}:${payload}`));
    const supplied = Buffer.from(parts.at(-1)!);
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied))
      throw new ApiException('BAD_REQUEST');
    const expiresAt = kind === 'confirm' ? Number(parts[1]) : null;
    if (kind === 'confirm' && (!Number.isSafeInteger(expiresAt) || expiresAt! * 1000 <= Date.now()))
      throw new ApiException('CONFLICT');
    return { id: parts[0]!, expiresAt: expiresAt === null ? null : new Date(expiresAt * 1000) };
  }

  private async sendEmail(payload: object, idempotencyKey: string) {
    const { RESEND_API_KEY, EMAIL_FROM } = this.config.values;
    if (!RESEND_API_KEY || !EMAIL_FROM) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({ from: EMAIL_FROM, ...payload }),
      signal: AbortSignal.timeout(12000),
    }).catch(() => null);
    if (!response?.ok) throw new ApiException('DEPENDENCY_UNAVAILABLE');
  }

  private async sendBatch(payload: object[], idempotencyKey: string) {
    const { RESEND_API_KEY } = this.config.values;
    if (!RESEND_API_KEY) throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const response = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    }).catch(() => null);
    if (!response?.ok) throw new Error('Batch delivery failed');
  }

  async startSubscription(email: string, idempotencyKey: string) {
    if (!this.config.values.RESEND_API_KEY || !this.config.values.EMAIL_FROM)
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const now = new Date();
    let row = await this.database.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(newsletterSubscriptions)
        .where(eq(newsletterSubscriptions.email, email))
        .for('update');
      if (existing?.status === 'active') return existing;
      const expiry = new Date(Math.floor((now.getTime() + CONFIRMATION_LIFETIME_MS) / 1000) * 1000);
      if (existing) {
        const shouldRenew =
          existing.status === 'unsubscribed' ||
          !existing.confirmationExpiresAt ||
          existing.confirmationExpiresAt <= now ||
          existing.confirmationExpiresAt.getMilliseconds() !== 0;
        const [updated] = await tx
          .update(newsletterSubscriptions)
          .set({
            status: 'pending',
            unsubscribedAt: null,
            confirmedAt: null,
            ...(shouldRenew ? { confirmationExpiresAt: expiry, confirmationSentAt: null } : {}),
            idempotencyKey,
          })
          .where(eq(newsletterSubscriptions.id, existing.id))
          .returning();
        return updated!;
      }
      const [created] = await tx
        .insert(newsletterSubscriptions)
        .values({
          id: randomUUID(),
          email,
          idempotencyKey,
          status: 'pending',
          confirmationExpiresAt: expiry,
        })
        .returning();
      return created!;
    });
    if (row.status !== 'pending') return { success: true as const };
    // A confirmation mail may be retried after a provider failure; suppress rapid repeat sends.
    if (row.confirmationSentAt && now.getTime() - row.confirmationSentAt.getTime() < 60_000)
      return { success: true as const };
    const expiry =
      row.confirmationExpiresAt ??
      new Date(Math.floor((now.getTime() + CONFIRMATION_LIFETIME_MS) / 1000) * 1000);
    if (!row.confirmationExpiresAt) {
      await this.database.db
        .update(newsletterSubscriptions)
        .set({ confirmationExpiresAt: expiry })
        .where(eq(newsletterSubscriptions.id, row.id));
      row = { ...row, confirmationExpiresAt: expiry };
    }
    const claimedAt = new Date();
    const [claim] = await this.database.db
      .update(newsletterSubscriptions)
      .set({ confirmationSentAt: claimedAt })
      .where(
        and(
          eq(newsletterSubscriptions.id, row.id),
          eq(newsletterSubscriptions.status, 'pending'),
          or(
            isNull(newsletterSubscriptions.confirmationSentAt),
            lt(newsletterSubscriptions.confirmationSentAt, new Date(now.getTime() - 60_000)),
          ),
        ),
      )
      .returning({ id: newsletterSubscriptions.id });
    if (!claim) return { success: true as const };
    const token = this.token('confirm', row.id, expiry);
    const url = new URL('/newsletter/confirm', this.config.values.FRONTEND_URL);
    url.searchParams.set('token', token);
    try {
      await this.sendEmail(
        {
          to: [email],
          subject: 'Confirm your Luxora updates',
          text: `Please confirm that you want to receive Luxora property updates by opening this link: ${url.toString()}\nThis link expires in 24 hours. If you did not subscribe, ignore this email.`,
          html: `<p>Please confirm that you want to receive Luxora property updates.</p><p><a href="${escapeHtml(url.toString())}">Confirm subscription</a></p><p>This link expires in 24 hours. If you did not subscribe, ignore this email.</p>`,
        },
        `newsletter-confirm:${row.id}:${Math.floor(expiry.getTime() / 1000)}`,
      );
    } catch (error) {
      await this.database.db
        .update(newsletterSubscriptions)
        .set({ confirmationSentAt: null })
        .where(
          and(
            eq(newsletterSubscriptions.id, row.id),
            eq(newsletterSubscriptions.confirmationSentAt, claimedAt),
          ),
        );
      throw error;
    }
    return { success: true as const };
  }

  async confirm(token: string) {
    const parsed = this.parseToken(token, 'confirm');
    const result = await this.database.db
      .update(newsletterSubscriptions)
      .set({ status: 'active', confirmedAt: new Date(), unsubscribedAt: null })
      .where(
        and(
          eq(newsletterSubscriptions.id, parsed.id),
          eq(newsletterSubscriptions.status, 'pending'),
          eq(newsletterSubscriptions.confirmationExpiresAt, parsed.expiresAt!),
        ),
      )
      .returning({ id: newsletterSubscriptions.id });
    if (!result.length) {
      const [alreadyConfirmed] = await this.database.db
        .select({ id: newsletterSubscriptions.id })
        .from(newsletterSubscriptions)
        .where(
          and(
            eq(newsletterSubscriptions.id, parsed.id),
            eq(newsletterSubscriptions.status, 'active'),
            eq(newsletterSubscriptions.confirmationExpiresAt, parsed.expiresAt!),
          ),
        );
      if (!alreadyConfirmed) throw new ApiException('CONFLICT');
    }
    return {
      success: true as const,
      message: 'Your subscription is confirmed. You’ll receive Luxora updates by email.',
    };
  }

  async unsubscribe(token: string) {
    const { id } = this.parseToken(token, 'unsubscribe');
    const updated = await this.database.db
      .update(newsletterSubscriptions)
      .set({ status: 'unsubscribed', unsubscribedAt: new Date() })
      .where(eq(newsletterSubscriptions.id, id))
      .returning({ id: newsletterSubscriptions.id });
    if (!updated.length) throw new ApiException('NOT_FOUND');
    return {
      success: true as const,
      message: 'You have been unsubscribed from Luxora email updates.',
    };
  }

  async adminPage(page: number, limit: number, search?: string) {
    const filter = search
      ? ilike(newsletterSubscriptions.email, `%${search.replace(/[\\%_]/g, '\\$&')}%`)
      : undefined;
    const [items, total, pending, active, unsubscribed] = await Promise.all([
      this.database.db
        .select({
          id: newsletterSubscriptions.id,
          email: newsletterSubscriptions.email,
          status: newsletterSubscriptions.status,
          createdAt: newsletterSubscriptions.createdAt,
          confirmedAt: newsletterSubscriptions.confirmedAt,
          unsubscribedAt: newsletterSubscriptions.unsubscribedAt,
        })
        .from(newsletterSubscriptions)
        .where(filter)
        .orderBy(desc(newsletterSubscriptions.createdAt))
        .limit(limit)
        .offset((page - 1) * limit),
      this.database.db.select({ value: count() }).from(newsletterSubscriptions).where(filter),
      this.database.db
        .select({ value: count() })
        .from(newsletterSubscriptions)
        .where(eq(newsletterSubscriptions.status, 'pending')),
      this.database.db
        .select({ value: count() })
        .from(newsletterSubscriptions)
        .where(eq(newsletterSubscriptions.status, 'active')),
      this.database.db
        .select({ value: count() })
        .from(newsletterSubscriptions)
        .where(eq(newsletterSubscriptions.status, 'unsubscribed')),
    ]);
    return {
      items: items.map((item) => ({
        ...item,
        createdAt: item.createdAt.toISOString(),
        confirmedAt: item.confirmedAt?.toISOString() ?? null,
        unsubscribedAt: item.unsubscribedAt?.toISOString() ?? null,
      })),
      counts: {
        pending: pending[0]!.value,
        active: active[0]!.value,
        unsubscribed: unsubscribed[0]!.value,
      },
      pagination: { page, limit, total: total[0]!.value },
    };
  }

  private campaignResult(row: typeof newsletterCampaigns.$inferSelect) {
    return {
      id: row.id,
      subject: row.subject,
      status: row.status as 'sending' | 'sent' | 'failed',
      recipientCount: row.recipientCount,
      sentCount: row.sentCount,
      failedCount: row.failedCount,
      createdAt: row.createdAt.toISOString(),
      completedAt: row.completedAt?.toISOString() ?? null,
    };
  }

  async sendTestCampaign(input: NewsletterCampaignInput, adminId: string) {
    const [admin] = await this.database.db
      .select({ email: users.email })
      .from(users)
      .where(and(eq(users.id, adminId), eq(users.role, 'admin')));
    if (!admin) throw new ApiException('NOT_FOUND');
    const contentHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const testSubject = `[Luxora test] ${input.subject}`;
    await this.sendEmail(
      {
        to: [admin.email],
        subject: testSubject,
        text: `This is a preview sent only to your administrator account. Subscribers have not been emailed.\n\n${input.body}`,
        html: `<p><strong>Preview only.</strong> Subscribers have not been emailed.</p><div style="font-family:Arial,sans-serif;white-space:pre-wrap;line-height:1.65">${escapeHtml(input.body)}</div>`,
      },
      `newsletter-test:${adminId}:${contentHash}`,
    );
    return {
      success: true as const,
      message:
        'Test email accepted for delivery to your administrator account. Subscribers were not emailed.',
    };
  }

  async createCampaign(input: NewsletterCampaignInput, adminId: string, idempotencyKey: string) {
    const payloadHash = createHash('sha256').update(JSON.stringify(input)).digest('hex');
    const [prior] = await this.database.db
      .select()
      .from(newsletterCampaigns)
      .where(eq(newsletterCampaigns.idempotencyKey, idempotencyKey));
    if (prior) {
      if (prior.payloadHash !== payloadHash) throw new ApiException('CONFLICT');
      return this.campaignResult(prior);
    }
    if (!this.config.values.RESEND_API_KEY || !this.config.values.EMAIL_FROM)
      throw new ApiException('DEPENDENCY_UNAVAILABLE');
    const recipients = await this.database.db
      .select({ id: newsletterSubscriptions.id, email: newsletterSubscriptions.email })
      .from(newsletterSubscriptions)
      .where(eq(newsletterSubscriptions.status, 'active'))
      .orderBy(newsletterSubscriptions.id)
      .limit(CAMPAIGN_LIMIT + 1);
    if (recipients.length === 0) throw new ApiException('CONFLICT');
    const recipientCount = Math.min(recipients.length, CAMPAIGN_LIMIT);
    if (recipients.length > CAMPAIGN_LIMIT) throw new ApiException('PAYLOAD_TOO_LARGE');
    const [created] = await this.database.db
      .insert(newsletterCampaigns)
      .values({
        id: randomUUID(),
        ...input,
        createdBy: adminId,
        idempotencyKey,
        payloadHash,
        status: 'sending',
        recipientCount,
      })
      .onConflictDoNothing({ target: newsletterCampaigns.idempotencyKey })
      .returning();
    if (!created) {
      const [raced] = await this.database.db
        .select()
        .from(newsletterCampaigns)
        .where(eq(newsletterCampaigns.idempotencyKey, idempotencyKey));
      if (!raced) throw new ApiException('DEPENDENCY_UNAVAILABLE');
      if (raced.payloadHash !== payloadHash) throw new ApiException('CONFLICT');
      return this.campaignResult(raced);
    }
    let sentCount = 0;
    let failedCount = 0;
    for (let offset = 0; offset < recipients.length; offset += PAGE_LIMIT) {
      const candidateBatch = recipients.slice(offset, offset + PAGE_LIMIT);
      const batch = await this.database.db
        .select({ id: newsletterSubscriptions.id, email: newsletterSubscriptions.email })
        .from(newsletterSubscriptions)
        .where(
          and(
            eq(newsletterSubscriptions.status, 'active'),
            inArray(
              newsletterSubscriptions.id,
              candidateBatch.map((recipient) => recipient.id),
            ),
          ),
        );
      if (!batch.length) continue;
      const payload = batch.map((recipient) => {
        const token = this.token('unsubscribe', recipient.id);
        const unsubscribe = new URL('/newsletter/unsubscribe', this.config.values.FRONTEND_URL);
        unsubscribe.searchParams.set('token', token);
        const oneClick = new URL('/api/newsletter/unsubscribe', this.config.values.FRONTEND_URL);
        oneClick.searchParams.set('token', token);
        return {
          from: this.config.values.EMAIL_FROM,
          to: [recipient.email],
          subject: input.subject,
          text: `${input.body}\n\nUnsubscribe from Luxora updates: ${unsubscribe.toString()}`,
          html: `<div style="font-family:Arial,sans-serif;white-space:pre-wrap;line-height:1.65">${escapeHtml(input.body)}</div><p><a href="${escapeHtml(unsubscribe.toString())}">Unsubscribe from Luxora updates</a></p>`,
          headers: {
            'List-Unsubscribe': `<${oneClick.toString()}>`,
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
          },
        };
      });
      try {
        await this.sendBatch(payload, `newsletter-campaign:${created.id}:${offset / PAGE_LIMIT}`);
        sentCount += batch.length;
      } catch {
        failedCount += recipients.length - offset;
        break;
      }
      await this.database.db
        .update(newsletterCampaigns)
        .set({ sentCount, failedCount: 0, recipientCount })
        .where(eq(newsletterCampaigns.id, created.id));
    }
    const status = failedCount === 0 ? 'sent' : 'failed';
    const [finished] = await this.database.db
      .update(newsletterCampaigns)
      .set({ status, sentCount, failedCount, recipientCount, completedAt: new Date() })
      .where(eq(newsletterCampaigns.id, created.id))
      .returning();
    return this.campaignResult(finished!);
  }

  async campaigns() {
    return this.database.db
      .select({
        id: newsletterCampaigns.id,
        subject: newsletterCampaigns.subject,
        status: newsletterCampaigns.status,
        recipientCount: newsletterCampaigns.recipientCount,
        sentCount: newsletterCampaigns.sentCount,
        failedCount: newsletterCampaigns.failedCount,
        createdAt: newsletterCampaigns.createdAt,
        completedAt: newsletterCampaigns.completedAt,
      })
      .from(newsletterCampaigns)
      .orderBy(desc(newsletterCampaigns.createdAt))
      .limit(50)
      .then((rows) =>
        rows.map((row) => ({
          ...row,
          status: row.status as 'sending' | 'sent' | 'failed',
          createdAt: row.createdAt.toISOString(),
          completedAt: row.completedAt?.toISOString() ?? null,
        })),
      );
  }
}
