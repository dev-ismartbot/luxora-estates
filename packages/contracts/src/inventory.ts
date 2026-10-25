import { z } from 'zod';

export const AreaSchema = z.strictObject({
  amount: z
    .string()
    .regex(/^\d+(?:\.\d{1,4})?$/)
    .refine((value) => Number(value) > 0),
  unit: z.enum(['sqft', 'sqm', 'acre', 'hectare']),
  basis: z.enum(['carpet', 'built_up', 'saleable', 'plot']),
});
export const PropertySpecificationsSchema = z
  .strictObject({
    areas: z.array(AreaSchema).max(4).default([]),
    floor: z.number().int().optional(),
    totalFloors: z.number().int().positive().optional(),
    parkingSpaces: z.number().int().nonnegative().optional(),
    furnishing: z.enum(['unfurnished', 'part_furnished', 'furnished']).optional(),
    tenure: z.enum(['freehold', 'leasehold', 'other']).optional(),
    constructionStatus: z.enum(['planned', 'under_construction', 'ready']).optional(),
    possessionDate: z.iso.date().optional(),
    yearBuilt: z.number().int().min(1000).max(9999).optional(),
    addressVisibility: z.enum(['exact', 'approximate']).default('exact'),
    sourceUrl: z
      .url()
      .refine((value) => ['https:', 'http:'].includes(new URL(value).protocol))
      .optional(),
    sourceReference: z.string().trim().max(200).optional(),
    verifiedAt: z.iso.datetime().optional(),
    verificationStatus: z
      .enum(['unverified', 'documents_requested', 'verified'])
      .default('unverified'),
  })
  .refine(
    (value) =>
      value.floor === undefined ||
      value.totalFloors === undefined ||
      value.floor <= value.totalFloors,
    { path: ['floor'], message: 'Floor cannot exceed total floors.' },
  );
export type PropertySpecifications = z.infer<typeof PropertySpecificationsSchema>;
export const OrganizationInputSchema = z.strictObject({
  name: z.string().trim().min(2).max(160),
  legalName: z.string().trim().min(2).max(200),
  countryCode: z.string().regex(/^[A-Z]{2}$/),
  website: z.url().optional(),
  registrationReference: z.string().trim().max(200).optional(),
});
export const DevelopmentInputSchema = z.strictObject({
  organizationId: z.uuid(),
  name: z.string().trim().min(2).max(200),
  country: z.string().trim().min(1),
  city: z.string().trim().min(1),
  cityId: z.uuid().optional(),
  description: z.string().trim().min(1).max(10000),
  status: z.enum(['planned', 'under_construction', 'ready']),
  amenities: z.array(z.string().trim().min(1)).max(100).default([]),
  reference: z.string().trim().max(200).optional(),
});
export const BuildingInputSchema = z.strictObject({
  developmentId: z.uuid(),
  name: z.string().trim().min(1).max(160),
  totalFloors: z.number().int().positive().optional(),
});
export const UnitTypeInputSchema = z.strictObject({
  developmentId: z.uuid(),
  name: z.string().trim().min(1).max(160),
  bedrooms: z.number().int().nonnegative(),
  bathrooms: z.number().int().nonnegative(),
  areas: z.array(AreaSchema).max(4).default([]),
});
export const AssetInputSchema = z.strictObject({
  organizationId: z.uuid(),
  developmentId: z.uuid().optional(),
  buildingId: z.uuid().optional(),
  unitTypeId: z.uuid().optional(),
  kind: z.enum(['apartment', 'house', 'land', 'other']),
  reference: z.string().trim().min(1).max(160),
  country: z.string().trim().min(1),
  city: z.string().trim().min(1),
  cityId: z.uuid().optional(),
  specifications: PropertySpecificationsSchema,
});
export const ListingLifecycleSchema = z.strictObject({
  status: z.enum(['available', 'withdrawn', 'under_offer', 'sold', 'expired']),
  reason: z.string().trim().min(3).max(1000),
  expectedUpdatedAt: z.iso.datetime(),
});
export const ReviewDecisionSchema = z.strictObject({
  reason: z.string().trim().min(3).max(1000).optional(),
});
export const MediaMetadataSchema = z.strictObject({
  altText: z.string().trim().max(250).optional(),
  caption: z.string().trim().max(500).optional(),
  category: z.enum(['exterior', 'interior', 'floor_plan', 'video_tour', 'other']).optional(),
  rightsConfirmed: z.boolean().optional(),
});
