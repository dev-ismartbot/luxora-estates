import { createHmac, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { z } from '@luxora/contracts';
import { ApiConfig } from '../config/config.module.js';

export type ProviderOrder = { id: string; amount: number; currency: string; receipt: string };
export type ProviderPayment = {
  id: string;
  orderId: string;
  amount: number;
  currency: string;
  status: string;
  captured: boolean;
};
export type CreateProviderOrder = { amount: number; currency: string; receipt: string };

export abstract class PaymentGateway {
  abstract get keyId(): string | null;
  abstract createOrder(input: CreateProviderOrder): Promise<ProviderOrder>;
  abstract getOrder(id: string): Promise<ProviderOrder & { status: string }>;
  abstract getPayment(id: string): Promise<ProviderPayment>;
  abstract paymentsForOrder(id: string): Promise<ProviderPayment[]>;
  abstract verifySignature(orderId: string, paymentId: string, signature: string): boolean;
}

const ProviderOrderSchema = z.object({
  id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().length(3),
  receipt: z.string().nullable().optional(),
  status: z.string().optional(),
});
const ProviderPaymentSchema = z.object({
  id: z.string().min(1),
  order_id: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().length(3),
  status: z.string(),
  captured: z.boolean().optional(),
});
const PaymentCollectionSchema = z.object({ items: z.array(ProviderPaymentSchema) });

@Injectable()
export class RazorpayPaymentGateway extends PaymentGateway {
  constructor(@Inject(ApiConfig) private readonly config: ApiConfig) {
    super();
  }

  get keyId() {
    return this.config.values.RAZORPAY_KEY_ID ?? null;
  }

  private get credentials() {
    const { RAZORPAY_KEY_ID: id, RAZORPAY_KEY_SECRET: secret } = this.config.values;
    if (!id || !secret) throw new Error('Payment provider is not configured');
    return { id, secret };
  }

  private async request(path: string, init?: RequestInit): Promise<unknown> {
    const { id, secret } = this.credentials;
    const response = await fetch(`https://api.razorpay.com/v1${path}`, {
      ...init,
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}`,
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
      },
      signal: AbortSignal.timeout(this.config.values.RAZORPAY_API_TIMEOUT_MS),
      cache: 'no-store',
    });
    if (!response.ok) {
      const error = new Error('Payment provider request failed') as Error & { status?: number };
      error.status = response.status;
      throw error;
    }
    return response.json();
  }

  async createOrder(input: CreateProviderOrder): Promise<ProviderOrder> {
    const value = ProviderOrderSchema.parse(
      await this.request('/orders', {
        method: 'POST',
        body: JSON.stringify({
          amount: input.amount,
          currency: input.currency,
          receipt: input.receipt,
          partial_payment: false,
        }),
      }),
    );
    return {
      id: value.id,
      amount: value.amount,
      currency: value.currency,
      receipt: value.receipt ?? '',
    };
  }

  async getOrder(id: string) {
    const value = ProviderOrderSchema.parse(
      await this.request(`/orders/${encodeURIComponent(id)}`),
    );
    return {
      id: value.id,
      amount: value.amount,
      currency: value.currency,
      receipt: value.receipt ?? '',
      status: value.status ?? 'unknown',
    };
  }

  async getPayment(id: string): Promise<ProviderPayment> {
    const value = ProviderPaymentSchema.parse(
      await this.request(`/payments/${encodeURIComponent(id)}`),
    );
    return {
      id: value.id,
      orderId: value.order_id,
      amount: value.amount,
      currency: value.currency,
      status: value.status,
      captured: value.captured ?? value.status === 'captured',
    };
  }

  async paymentsForOrder(id: string): Promise<ProviderPayment[]> {
    const value = PaymentCollectionSchema.parse(
      await this.request(`/orders/${encodeURIComponent(id)}/payments`),
    );
    return value.items.map((payment) => ({
      id: payment.id,
      orderId: payment.order_id,
      amount: payment.amount,
      currency: payment.currency,
      status: payment.status,
      captured: payment.captured ?? payment.status === 'captured',
    }));
  }

  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    try {
      const { secret } = this.credentials;
      const expected = createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest();
      const supplied = Buffer.from(signature, 'hex');
      return supplied.length === expected.length && timingSafeEqual(supplied, expected);
    } catch {
      return false;
    }
  }
}
