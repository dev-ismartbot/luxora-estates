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

export const BuilderViewingRequestSchema = z.strictObject({
  id: z.uuid(),
  source: z.enum(['enquiry', 'appointment']),
  propertyId: z.uuid(),
  propertyTitle: z.string(),
  city: z.string(),
  country: z.string(),
  type: z.enum(['viewing', 'site_visit', 'video_tour']),
  preferredDate: dateSchema,
  preferredTime: z.string().nullable(),
  requesterName: z.string(),
  requesterPhone: z.string(),
  requesterEmail: z.string().email().nullable(),
  message: z.string().nullable(),
  status: z.enum(['to_contact', 'contacted', 'finished']),
  statusUpdatedAt: z.iso.datetime(),
  createdAt: z.iso.datetime(),
});

export const BuilderViewingRequestStatusSchema = z.strictObject({
  status: z.enum(['to_contact', 'contacted', 'finished']),
});

export const BuilderViewingRequestStatusResultSchema = BuilderViewingRequestStatusSchema.extend({
  id: z.uuid(),
  statusUpdatedAt: z.iso.datetime(),
});

export const BuilderViewingRequestsPageSchema = z.strictObject({
  items: z.array(BuilderViewingRequestSchema),
  counts: z.strictObject({
    to_contact: z.number().int().nonnegative(),
    contacted: z.number().int().nonnegative(),
    finished: z.number().int().nonnegative(),
  }),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
});
export type BuilderViewingRequestsPage = z.infer<typeof BuilderViewingRequestsPageSchema>;

export const NewsletterSubscriptionResponseSchema = z.strictObject({ success: z.literal(true) });

export const NewsletterTokenSchema = z.strictObject({ token: z.string().min(20).max(2048) });
export const NewsletterActionResponseSchema = z.strictObject({
  success: z.literal(true),
  message: z.string(),
});
export const NewsletterAdminQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(200).optional(),
});
export const NewsletterSubscriberSchema = z.strictObject({
  id: z.uuid(),
  email: z.string().email(),
  status: z.enum(['pending', 'active', 'unsubscribed']),
  createdAt: z.iso.datetime(),
  confirmedAt: z.iso.datetime().nullable(),
  unsubscribedAt: z.iso.datetime().nullable(),
});
export const NewsletterAdminPageSchema = z.strictObject({
  items: z.array(NewsletterSubscriberSchema),
  counts: z.strictObject({
    pending: z.number().int().nonnegative(),
    active: z.number().int().nonnegative(),
    unsubscribed: z.number().int().nonnegative(),
  }),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
});
export const NewsletterCampaignInputSchema = z.strictObject({
  subject: z
    .string()
    .trim()
    .min(3)
    .max(160)
    .refine(
      (value) =>
        Array.from(value).every((character) => {
          const code = character.charCodeAt(0);
          return code >= 32 && code !== 127;
        }),
      'Invalid email subject',
    ),
  body: z.string().trim().min(10).max(12000),
});
export const NewsletterCampaignSchema = z.strictObject({
  id: z.uuid(),
  subject: z.string(),
  status: z.enum(['sending', 'sent', 'failed']),
  recipientCount: z.number().int().nonnegative(),
  sentCount: z.number().int().nonnegative(),
  failedCount: z.number().int().nonnegative(),
  createdAt: z.iso.datetime(),
  completedAt: z.iso.datetime().nullable(),
});

export type EnquiryInput = z.infer<typeof EnquiryInputSchema>;
export type AppointmentInput = z.infer<typeof AppointmentInputSchema>;
export type NewsletterInput = z.infer<typeof NewsletterInputSchema>;
export type NewsletterCampaignInput = z.infer<typeof NewsletterCampaignInputSchema>;
export type NewsletterSubscriber = z.infer<typeof NewsletterSubscriberSchema>;
export type NewsletterAdminPage = z.infer<typeof NewsletterAdminPageSchema>;
export type NewsletterCampaign = z.infer<typeof NewsletterCampaignSchema>;
