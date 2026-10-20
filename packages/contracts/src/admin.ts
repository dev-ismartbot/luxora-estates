import { z } from 'zod';
import { AccountRoleSchema } from './api.js';

export const AdminRegistrationSchema = z.strictObject({
  id: z.uuid(),
  name: z.string(),
  email: z.string().email(),
  role: AccountRoleSchema,
  createdAt: z.iso.datetime(),
});

export const AdminDashboardSchema = z.strictObject({
  totalUsers: z.number().int().nonnegative(),
  totalBuilders: z.number().int().nonnegative(),
  activeListings: z.number().int().nonnegative(),
  fixedPricePortfolio: z.strictObject({
    currency: z.literal('INR'),
    amount: z
      .string()
      .regex(/^\d+\.\d{2}$/)
      .nullable(),
    listingCount: z.number().int().nonnegative(),
    unconvertedListingCount: z.number().int().nonnegative(),
    rateUpdatedAt: z.iso.datetime().nullable(),
  }),
  recentRegistrations: z.array(AdminRegistrationSchema).max(6),
});

export type AdminDashboard = z.infer<typeof AdminDashboardSchema>;
export type AdminRegistration = z.infer<typeof AdminRegistrationSchema>;
