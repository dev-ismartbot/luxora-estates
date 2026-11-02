import { validPostcode } from './markets.js';
import { z } from 'zod';
import { compareMoney } from './money.js';
import { PropertySpecificationsSchema } from './inventory.js';

export const PriceCurrencySchema = z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED']);
const MoneySchema = z
  .string()
  .regex(/^\d+(?:\.\d{1,2})?$/)
  .refine((value) => /^\d+(?:\.\d{1,2})?$/.test(value) && compareMoney(value, '0') > 0);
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
    .refine(
      (value) =>
        !/^\d+(?:\.\d{1,2})?$/.test(value.minimum) ||
        !/^\d+(?:\.\d{1,2})?$/.test(value.maximum) ||
        compareMoney(value.maximum, value.minimum) >= 0,
    ),
  z.strictObject({ mode: z.literal('contact'), currency: PriceCurrencySchema }),
]);

export const PropertyInputSchema = z
  .strictObject({
    publicationExpiresAt: z.iso.datetime().optional(),
    title: z.string().trim().min(1),
    description: z.string().trim().min(1),
    propertyType: z.string().trim().min(1),
    listingType: z.literal('sale').default('sale'),
    street: z.string().trim().min(1),
    city: z.string().trim().min(1),
    cityId: z.uuid().optional(),
    country: z.string().trim().min(1),
    zip: z.string().trim().max(30).default(''),
    organizationId: z.uuid().optional(),
    assetId: z.uuid().optional(),
    developmentId: z.uuid().optional(),
    specifications: PropertySpecificationsSchema.optional(),
    latitude: z.number().finite().min(-90).max(90).optional(),
    longitude: z.number().finite().min(-180).max(180).optional(),
    bedrooms: z.number().int().nonnegative(),
    bathrooms: z.number().int().nonnegative(),
    features: z.array(z.string()).default([]),
    price: PropertyPriceSchema,
    mediaIds: z.array(z.uuid()).min(1).max(15),
  })
  .refine((value) => value.mediaIds.length === new Set(value.mediaIds).size, {
    message: 'Media IDs must be unique.',
    path: ['mediaIds'],
  })
  .refine((value) => (value.latitude === undefined) === (value.longitude === undefined), {
    message: 'Provide both coordinates or neither.',
    path: ['latitude'],
  })
  .refine((value) => validPostcode(value.country, value.zip), {
    path: ['zip'],
    message: 'Check the postal code for the selected country.',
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
  altText: z.string().nullable().optional(),
  caption: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
});
export const OwnedPropertySchema = z.strictObject({
  id: z.uuid(),
  ownerId: z.uuid(),
  publicationExpiresAt: z.iso.datetime().nullable().optional(),
  organizationId: z.uuid().nullable().optional(),
  assetId: z.uuid().nullable().optional(),
  developmentId: z.uuid().nullable().optional(),
  specifications: PropertySpecificationsSchema.optional(),
  title: z.string(),
  description: z.string(),
  propertyType: z.string(),
  listingType: z.string(),
  status: z.string(),
  street: z.string(),
  city: z.string(),
  cityId: z.uuid().nullable().optional(),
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
  hasMore: z.boolean().optional(),
  editRequests: z.array(PendingEditSchema),
  deletionRequests: z.array(PendingDeletionSchema),
});
export type AdminPendingRequests = z.infer<typeof AdminPendingRequestsSchema>;
