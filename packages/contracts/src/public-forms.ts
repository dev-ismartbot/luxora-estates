import { z } from 'zod';

const emailSchema = z.string().trim().toLowerCase().email();
const phoneSchema = z
  .string()
  .trim()
  .transform((value) => value.replace(/[\s().-]/g, ''))
  .refine((value) => /^\+?[0-9]+$/.test(value), 'Invalid phone number');
const nameSchema = z.string().trim().min(2);
const nullableText = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z.string().trim().optional(),
);
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return Number.isFinite(date.valueOf()) && date.toISOString().slice(0, 10) === value;
  });
const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,6})?)?$/)
  .optional();

export const EnquiryInputSchema = z.strictObject({
  propertyId: z.uuid(),
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema,
  preferredDate: dateSchema,
  message: nullableText,
});

export const AppointmentInputSchema = z.strictObject({
  propertyId: z.uuid(),
  visitType: z.enum(['site_visit', 'video_tour']),
  date: dateSchema,
  time: timeSchema,
  name: nameSchema,
  phone: phoneSchema,
  email: emailSchema.optional(),
  notes: nullableText,
});

export const NewsletterInputSchema = z.strictObject({ email: emailSchema });

export const PublicFormReceiptSchema = z.strictObject({
  id: z.uuid(),
  status: z.literal('received'),
  createdAt: z.string().datetime(),
});

export const NewsletterSubscriptionResponseSchema = z.strictObject({ success: z.literal(true) });

export type EnquiryInput = z.infer<typeof EnquiryInputSchema>;
export type AppointmentInput = z.infer<typeof AppointmentInputSchema>;
export type NewsletterInput = z.infer<typeof NewsletterInputSchema>;
