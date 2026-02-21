import { z } from 'zod';

export const superAdminLoginSchema = z.object({
  email: z.string().email().toLowerCase().trim(),
  password: z.string().min(1),
});

export const approveVendorSchema = z.object({
  subscriptionFee: z.number().positive(),
});

export const rejectVendorSchema = z.object({
  rejectionRemarks: z.string().min(1).optional(),
});
