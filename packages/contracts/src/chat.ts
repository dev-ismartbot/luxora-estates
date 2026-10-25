import { z } from 'zod';
import { PropertyCardSchema, PropertyDetailSchema } from './discovery.js';

const Label = z.string().trim().min(1).max(120);
const Amount = z
  .string()
  .regex(/^\d{1,16}(?:\.\d{1,2})?$/)
  .refine((v) => Number(v) > 0);
export const ChatFiltersSchema = z.strictObject({
  country: Label.optional(),
  city: Label.optional(),
  cityId: z.uuid().optional(),
  region: Label.optional(),
  propertyType: Label.optional(),
  listingType: z.enum(['sale', 'rent']).optional(),
  minBedrooms: z.number().int().min(0).max(100).optional(),
  maxBedrooms: z.number().int().min(0).max(100).optional(),
  minPriceInr: Amount.optional(),
  maxPriceInr: Amount.optional(),
  budgetCurrency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED']).optional(),
  minBathrooms: z.number().int().min(0).max(100).optional(),
  maxBathrooms: z.number().int().min(0).max(100).optional(),
  company: Label.optional(),
  minArea: Amount.optional(),
  maxArea: Amount.optional(),
  areaUnit: z.enum(['sqft', 'sqm', 'acre', 'hectare']).optional(),
  areaBasis: z.enum(['carpet', 'built_up', 'saleable', 'plot']).optional(),
  sort: z.enum(['recommended', 'newest', 'price_asc', 'price_desc']).optional(),
  required: z.array(Label).max(12).default([]),
  preferred: z.array(Label).max(12).default([]),
  excluded: z.array(Label).max(12).default([]),
});
export type ChatFilters = z.infer<typeof ChatFiltersSchema>;
export const ChatRequestSchema = z.strictObject({
  requestId: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[A-Za-z0-9_-]+$/)
    .optional(),
  message: z.string().trim().min(1).max(500),
  sessionToken: z.string().min(1).max(4096).optional(),
});
export const ChatPlanSchema = z.strictObject({
  intent: z.enum([
    'search',
    'refine',
    'details',
    'compare',
    'similar',
    'general',
    'unrelated',
    'clarify',
    'more',
  ]),
  filters: ChatFiltersSchema.partial(),
  clear: z
    .array(
      z.enum([
        'country',
        'city',
        'region',
        'propertyType',
        'listingType',
        'minBedrooms',
        'maxBedrooms',
        'minPriceInr',
        'maxPriceInr',
        'budgetCurrency',
        'minBathrooms',
        'maxBathrooms',
        'company',
        'minArea',
        'maxArea',
        'areaUnit',
        'areaBasis',
        'sort',
        'required',
        'preferred',
        'excluded',
      ]),
    )
    .max(24)
    .default([]),
  removeAmenities: z.array(Label).max(12).default([]),
  references: z.array(z.number().int().min(1).max(8)).max(2).default([]),
  question: z.string().trim().max(300).optional(),
});
export type ChatPlan = z.infer<typeof ChatPlanSchema>;
export const ChatReadySchema = z.strictObject({
  configured: z.boolean(),
  providerConfigured: z.boolean(),
  provider: z.enum(['groq', 'ollama']),
  model: z.string().max(120),
});
export const ChatPresentationSchema = z.strictObject({
  kind: z.enum(['search', 'details', 'compare']),
  matches: z
    .array(z.strictObject({ propertyId: z.uuid(), labels: z.array(z.string().max(160)).max(12) }))
    .max(8)
    .default([]),
  details: z.array(PropertyDetailSchema).max(8),
  notes: z.array(z.string().max(500)).max(4),
});
export const ChatEventSchemas = {
  presentation: ChatPresentationSchema,
  criteria: z.strictObject({ items: z.array(z.string().max(200)).max(24) }),
  session: z.strictObject({ sessionToken: z.string(), contextExpiresAt: z.iso.datetime() }),
  status: z.strictObject({
    code: z.enum(['interpreting', 'searching', 'answering']),
    message: z.string(),
  }),
  properties: z.strictObject({ items: z.array(PropertyCardSchema).max(8) }),
  delta: z.strictObject({ text: z.string().max(8000) }),
  suggestions: z.strictObject({ items: z.array(z.string().max(300)).max(4) }),
  error: z.strictObject({
    code: z.enum(['CHAT_TIMEOUT', 'CHAT_UNAVAILABLE', 'CHAT_FAILED', 'CHAT_RATE_LIMITED']),
    message: z.string(),
    retryable: z.boolean(),
  }),
  done: z.strictObject({ outcome: z.enum(['success', 'error']) }),
};
export type ChatEventName = keyof typeof ChatEventSchemas;
export type ChatEmit = <K extends ChatEventName>(
  event: K,
  data: z.infer<(typeof ChatEventSchemas)[K]>,
) => Promise<void>;
