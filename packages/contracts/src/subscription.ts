import { z } from 'zod';

export const PlanSchema = z.strictObject({
  id: z.uuid(),
  name: z.string().min(1),
  price: z.string().regex(/^\d+(?:\.\d+)?$/),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED']),
  propertyLimit: z.number().int().nonnegative(),
  durationDays: z.number().int().positive(),
  active: z.boolean(),
});

export const PlanCreateSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  price: z.string().regex(/^\d+(?:\.\d+)?$/),
  currency: z.enum(['INR', 'USD', 'EUR', 'GBP', 'AED']),
  propertyLimit: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
  durationDays: z.number().int().positive().max(36500),
  active: z.boolean(),
});
export const PlanPatchSchema = PlanCreateSchema.partial().refine(
  (input) => Object.keys(input).length > 0,
);
export const PlanSettingsSchema = z.strictObject({
  freePropertyLimit: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable(),
});
export const FreeLimitUpdateSchema = z.strictObject({
  key: z.literal('FREE_PROPERTY_LIMIT'),
  value: z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER),
});

export type Plan = z.infer<typeof PlanSchema>;
export type PlanCreate = z.infer<typeof PlanCreateSchema>;
export type PlanPatch = z.infer<typeof PlanPatchSchema>;
