import { z } from 'zod';
import { PublicBuilderSchema } from './profile.js';
import { PriceCurrencySchema, PropertyMediaSchema, PropertyPriceSchema } from './property.js';
import { PropertySpecificationsSchema } from './inventory.js';

const DecimalString = z.string().regex(/^\d+(?:\.\d{1,2})?$/);
const ExchangeRateString = z
  .string()
  .max(64)
  .regex(/^\d+(?:\.\d+)?$/)
  .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0);

export const PropertySearchQuerySchema = z
  .strictObject({
    q: z.string().trim().min(1).max(120).optional(),
    country: z.string().trim().min(1).optional(),
    city: z.string().trim().min(1).optional(),
    cityId: z.uuid().optional(),
    propertyType: z.string().trim().min(1).optional(),
    maxPriceInr: DecimalString.refine((value) => Number(value) > 0).optional(),
    minPriceInr: DecimalString.refine((value) => Number(value) > 0).optional(),
    sort: z.enum(['newest', 'price_asc', 'price_desc']).optional(),
    minBathrooms: z.coerce.number().int().nonnegative().optional(),
    furnishing: z.enum(['unfurnished', 'part_furnished', 'furnished']).optional(),
    constructionStatus: z.enum(['planned', 'under_construction', 'ready']).optional(),
    features: z.string().max(1000).optional(),
    minAreaSqm: z.coerce.number().positive().optional(),
    areaBasis: z.enum(['carpet', 'built_up', 'saleable', 'plot']).optional(),
    builderId: z.uuid().optional(),
    minBedrooms: z.coerce.number().int().nonnegative().optional(),
    latitude: z.coerce.number().finite().min(-90).max(90).optional(),
    longitude: z.coerce.number().finite().min(-180).max(180).optional(),
    radiusKm: z.coerce.number().positive().optional(),
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
  })
  .refine((query) => (query.latitude === undefined) === (query.longitude === undefined), {
    message: 'Latitude and longitude must be supplied together.',
  })
  .refine((query) => (query.page === undefined) === (query.limit === undefined), {
    message: 'Page and limit must be supplied together.',
  })
  .refine((query) => query.radiusKm === undefined || query.latitude !== undefined, {
    message: 'A radius requires latitude and longitude.',
  })
  .refine(
    (query) => query.page === undefined || Number.isSafeInteger((query.page - 1) * query.limit!),
    { message: 'Page offset is out of range.' },
  );

export const PropertyCardSchema = z.strictObject({
  id: z.uuid(),
  developmentId: z.uuid().nullable().optional(),
  specifications: PropertySpecificationsSchema.optional(),
  title: z.string(),
  propertyType: z.string(),
  listingType: z.string(),
  city: z.string(),
  country: z.string(),
  bedrooms: z.number().int(),
  bathrooms: z.number().int(),
  price: PropertyPriceSchema.nullable(),
  legacyPriceText: z.string().nullable(),
  coverMedia: PropertyMediaSchema.nullable(),
  builder: PublicBuilderSchema,
  createdAt: z.iso.datetime(),
});

export const PropertyDetailSchema = z.strictObject({
  publicationExpiresAt: z.iso.datetime().nullable().optional(),
  id: z.uuid(),
  developmentId: z.uuid().nullable().optional(),
  assetId: z.uuid().nullable().optional(),
  organizationId: z.uuid().nullable().optional(),
  specifications: PropertySpecificationsSchema.optional(),
  title: z.string(),
  description: z.string(),
  propertyType: z.string(),
  listingType: z.string(),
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
  media: z.array(PropertyMediaSchema),
  builder: PublicBuilderSchema,
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

export const PaginatedPropertySearchSchema = z.strictObject({
  items: z.array(PropertyCardSchema),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
});
export const PropertySearchResultSchema = z.union([
  z.array(PropertyCardSchema),
  PaginatedPropertySearchSchema,
]);

export const PropertyStatsSchema = z.strictObject({
  availableListings: z.number().int().nonnegative(),
  builderAccounts: z.number().int().nonnegative(),
  countries: z.number().int().nonnegative(),
  cities: z.number().int().nonnegative(),
});

export const ExchangeRatesSchema = z.strictObject({
  base: z.literal('INR'),
  ratesToInr: z.strictObject({
    INR: z.literal('1'),
    USD: ExchangeRateString.nullable(),
    EUR: ExchangeRateString.nullable(),
    GBP: ExchangeRateString.nullable(),
    AED: ExchangeRateString.nullable(),
  }),
  updatedAt: z.iso.datetime().nullable(),
});

export const MaxPriceSchema = z.strictObject({ maxPriceInr: DecimalString.nullable() });
export const CountriesSchema = z.array(z.string());
export const CitiesSchema = z.array(z.string());

export type PropertyCard = z.infer<typeof PropertyCardSchema>;
export type PropertyDetail = z.infer<typeof PropertyDetailSchema>;
export type PropertySearchQuery = z.infer<typeof PropertySearchQuerySchema>;
export type ExchangeRates = z.infer<typeof ExchangeRatesSchema>;
export type DisplayCurrency = z.infer<typeof PriceCurrencySchema>;
