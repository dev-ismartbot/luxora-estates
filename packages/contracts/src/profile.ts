import { z } from 'zod';
import { AccountRoleSchema } from './api.js';

const NullableText = z.string().nullable();
const SpecializationsSchema = z.array(z.string().min(1).max(100)).max(50);

export const ProfileSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.string().email(),
  role: AccountRoleSchema,
  phone: NullableText,
  bio: NullableText,
  photoMediaId: z.uuid().nullable(),
  photoUrl: NullableText,
  company: NullableText,
  specializations: SpecializationsSchema,
  createdAt: z.iso.datetime(),
  entitlement: z.strictObject({
    planId: z.uuid().nullable(),
    planName: z.string().nullable(),
    limit: z.number().int().nonnegative().nullable(),
    used: z.number().int().nonnegative(),
    remaining: z.number().int().nonnegative().nullable(),
    expiresAt: z.iso.datetime().nullable(),
    configured: z.boolean(),
  }),
});

export const PublicBuilderSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  photoUrl: NullableText,
  bio: NullableText,
  phone: NullableText,
  company: NullableText,
  specializations: SpecializationsSchema,
  createdAt: z.iso.datetime(),
});

export const PublicBuilderPageQuerySchema = z
  .strictObject({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    q: z.string().trim().min(1).max(200).optional(),
  })
  .refine((query) => (query.page === undefined) === (query.limit === undefined), {
    message: 'Page and limit must be supplied together.',
  })
  .refine(
    (query) => query.page === undefined || Number.isSafeInteger((query.page - 1) * query.limit!),
    { message: 'Page offset is out of range.' },
  );

export const PaginatedPublicBuildersSchema = z.strictObject({
  items: z.array(PublicBuilderSchema),
  pagination: z.strictObject({
    page: z.number().int().positive(),
    limit: z.number().int().positive(),
    total: z.number().int().nonnegative(),
  }),
});

export const AdminUserSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.string().email(),
  role: AccountRoleSchema,
  phone: NullableText,
  bio: NullableText,
  photoMediaId: z.uuid().nullable(),
  company: NullableText,
  specializations: SpecializationsSchema,
  createdAt: z.iso.datetime(),
  lastLoginAt: z.iso.datetime().nullable(),
  deletedAt: z.iso.datetime().nullable(),
});
export type AdminUser = z.infer<typeof AdminUserSchema>;

export const UpdateProfileSchema = z
  .strictObject({
    name: z.string().trim().min(2).max(200).optional(),
    phone: z.string().trim().max(50).nullable().optional(),
    bio: z.string().max(500).nullable().optional(),
    photoMediaId: z.uuid().nullable().optional(),
    company: z.string().trim().max(200).nullable().optional(),
    specializations: SpecializationsSchema.optional(),
  })
  .refine((value) => Object.keys(value).length > 0);

export const UploadedMediaSchema = z.strictObject({
  mediaId: z.uuid(),
  url: z.string(),
  kind: z.enum(['image', 'video']),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm']),
  sizeBytes: z.number().int().positive(),
  uploadStatus: z.literal('uploaded'),
});

export type Profile = z.infer<typeof ProfileSchema>;
export type PublicBuilder = z.infer<typeof PublicBuilderSchema>;
export type PublicBuilderPageQuery = z.infer<typeof PublicBuilderPageQuerySchema>;
export type UpdateProfile = z.infer<typeof UpdateProfileSchema>;
export type UploadedMedia = z.infer<typeof UploadedMediaSchema>;
