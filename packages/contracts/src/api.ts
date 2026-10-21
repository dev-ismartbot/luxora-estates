import { z } from 'zod';

export const AccountRoleSchema = z.enum(['individual', 'builder', 'admin']);
export type AccountRole = z.infer<typeof AccountRoleSchema>;

// Internal server identity; never accept this object from a request body or header.
export const PrincipalSchema = z.strictObject({
  id: z.uuid(),
  role: AccountRoleSchema,
  sessionId: z.uuid().optional(),
  mfaPending: z.boolean().optional(),
});
export type Principal = z.infer<typeof PrincipalSchema>;

export const ApiErrorResponseSchema = z.strictObject({
  error: z.strictObject({
    code: z.string(),
    message: z.string(),
    fields: z.record(z.string(), z.array(z.string())).optional(),
  }),
  requestId: z.uuid(),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export const ReadinessDataSchema = z.strictObject({ status: z.literal('ready') });
export const ReadinessResponseSchema = z.strictObject({ data: ReadinessDataSchema });

export function successResponseSchema<T extends z.ZodType>(data: T) {
  return z.strictObject({ data });
}
