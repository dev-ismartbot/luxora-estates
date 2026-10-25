import { z } from 'zod';
import { AccountRoleSchema } from './api.js';

export const SignupRoleSchema = z.enum(['individual', 'builder']);
export const EmailSchema = z.string().trim().toLowerCase().email().max(254);
export const RegisterSchema = z.strictObject({
  name: z.string().trim().min(2).max(200),
  email: EmailSchema,
  password: z.string().min(8).max(1024).regex(/[A-Z]/).regex(/[0-9]/),
  role: SignupRoleSchema,
});
export const LoginSchema = z.strictObject({
  email: EmailSchema,
  password: z.string().min(1).max(1024),
});
export const AuthUserSchema = z.strictObject({
  mfaRequired: z.boolean().optional(),
  id: z.uuid(),
  name: z.string(),
  email: EmailSchema,
  role: AccountRoleSchema,
});
export const SessionSchema = z.strictObject({
  accessToken: z.string(),
  expiresAt: z.iso.datetime(),
  user: AuthUserSchema,
});
export const CsrfSchema = z.strictObject({ csrfToken: z.string() });
export const OAuthExchangeSchema = z.strictObject({
  code: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
});
export const OAuthStartSchema = z.strictObject({ role: SignupRoleSchema.optional() });
export const OAuthCallbackSchema = z.strictObject({
  state: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  code: z.string().min(1).max(4096).optional(),
  error: z.string().max(256).optional(),
  scope: z.string().optional(),
  authuser: z.string().optional(),
  prompt: z.string().optional(),
  // Google includes the RFC 9207 authorization-response issuer parameter.
  iss: z.string().url().optional(),
});
export type AuthUser = z.infer<typeof AuthUserSchema>;
export type AuthSession = z.infer<typeof SessionSchema>;
export type RegisterInput = z.infer<typeof RegisterSchema>;
export type LoginInput = z.infer<typeof LoginSchema>;
export type SignupRole = z.infer<typeof SignupRoleSchema>;
