import { z } from 'zod';

export const CreatePaymentOrderSchema = z.strictObject({ planId: z.uuid() });
export const VerifyPaymentSchema = z.union([
  z.strictObject({ orderId: z.uuid() }),
  z.strictObject({
    orderId: z.uuid(),
    razorpayOrderId: z.string().min(1).max(128),
    razorpayPaymentId: z.string().min(1).max(128),
    razorpaySignature: z.string().regex(/^[a-f0-9]{64}$/i),
  }),
]);
export const PaymentOrderResponseSchema = z.strictObject({
  orderId: z.uuid(),
  providerOrderId: z.string().min(1),
  keyId: z.string().min(1),
  amountMinor: z.number().int().positive(),
  currency: z.string().length(3),
  plan: z.strictObject({
    id: z.uuid(),
    name: z.string(),
    propertyLimit: z.number().int().nonnegative(),
    durationDays: z.number().int().positive(),
  }),
  status: z.string(),
});
export const UnresolvedPaymentOrderSchema = z.strictObject({
  orderId: z.uuid(),
  providerOrderId: z.string().nullable(),
  status: z.string(),
  createdAt: z.string(),
  plan: z.record(z.string(), z.unknown()),
});
export const PaymentAppliedSchema = z.strictObject({
  orderId: z.uuid(),
  status: z.literal('applied'),
  alreadyApplied: z.boolean(),
  subscription: z.strictObject({
    planId: z.uuid(),
    propertyLimit: z.number().int().nonnegative(),
    expiresAt: z.string().datetime(),
  }),
});
export const PaymentPendingSchema = z.strictObject({
  orderId: z.uuid(),
  status: z.literal('pending'),
  retryable: z.literal(true),
});
export type CreatePaymentOrder = z.infer<typeof CreatePaymentOrderSchema>;
export type VerifyPayment = z.infer<typeof VerifyPaymentSchema>;
