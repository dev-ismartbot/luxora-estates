import { z } from 'zod';

export const PriceCurrencySchema = z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED']);
const MoneySchema = z
  .string()
  .regex(/^\d+(?:\.\d{1,2})?$/)
  .refine((value) => Number(value) > 0);
export const PropertyPriceSchema = z.discriminatedUnion('mode', [
  z.strictObject({
    mode: z.enum(['fixed', 'starting']),
    currency: PriceCurrencySchema,
    amount: MoneySchema,
  }),
  z
    .strictObject({
      mode: z.literal('range'),
      currency: PriceCurrencySchema,
      minimum: MoneySchema,
      maximum: MoneySchema,
    })
    .refine((value) => Number(value.maximum) >= Number(value.minimum)),
  z.strictObject({ mode: z.literal('contact'), currency: PriceCurrencySchema }),
]);

export const PropertyInputSchema = z
  .strictObject({
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    propertyType: z.string().trim().min(1),
    listingType: z.literal('sale').default('sale'),
    street: z.string().trim().min(1),
    city: z.string().trim().min(1),
    country: z.string().trim().min(1),
    zip: z.string().trim().min(1),
    latitude: z.number().finite().min(-90).max(90),
    longitude: z.number().finite().min(-180).max(180),
    bedrooms: z.number().int(),
    bathrooms: z.number().int(),
    features: z.array(z.string()).default([]),
    price: PropertyPriceSchema,
    mediaIds: z.array(z.uuid()).min(1).max(15),
  })
  .refine((value) => value.mediaIds.length === new Set(value.mediaIds).size, {
    message: 'Media IDs must be unique.',
    path: ['mediaIds'],
  });
export type PropertyInput = z.infer<typeof PropertyInputSchema>;
export const PropertyAllowanceSchema = z.strictObject({
  limit: z.number().int().nonnegative(),
  used: z.number().int().nonnegative(),
  remaining: z.number().int().nonnegative(),
});

export const PropertyMediaSchema = z.strictObject({
  id: z.uuid(),
  url: z.string(),
  kind: z.enum(['image', 'video']),
  displayOrder: z.number().int().nullable(),
});
export const OwnedPropertySchema = z.strictObject({
  id: z.uuid(),
  ownerId: z.uuid(),
  title: z.string(),
  description: z.string(),
  propertyType: z.string(),
  listingType: z.string(),
  status: z.string(),
  street: z.string(),
  city: z.string(),
  country: z.string(),
  zip: z.string(),
  latitude: z.number().nullable(),
  longitude: z.number().nullable(),
  bedrooms: z.number().int(),
  bathrooms: z.number().int(),
  features: z.array(z.string()),
  price: PropertyPriceSchema.nullable(),
  legacyPriceText: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
  deletedAt: z.iso.datetime().nullable(),
  media: z.array(PropertyMediaSchema),
  pendingEdit: z.boolean(),
  pendingEditRequestId: z.uuid().nullable(),
  pendingDeletion: z.boolean(),
  pendingDeletionRequestId: z.uuid().nullable(),
  deletionReason: z.string().nullable(),
});
export type OwnedProperty = z.infer<typeof OwnedPropertySchema>;
export const DeleteRequestSchema = z.strictObject({
  reason: z.string().trim().optional(),
});
export const PendingEditSchema = z.strictObject({
  requestId: z.uuid(),
  property: OwnedPropertySchema,
  proposedState: z.record(z.string(), z.unknown()),
});
export const PendingDeletionSchema = z.strictObject({
  requestId: z.uuid(),
  property: OwnedPropertySchema,
  reason: z.string().nullable(),
});
export const AdminPendingRequestsSchema = z.strictObject({
  editRequests: z.array(PendingEditSchema),
  deletionRequests: z.array(PendingDeletionSchema),
});
export type AdminPendingRequests = z.infer<typeof AdminPendingRequestsSchema>;
