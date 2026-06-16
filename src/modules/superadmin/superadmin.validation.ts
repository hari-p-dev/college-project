import { z as ValidateSchema } from 'zod';

export const superAdminLoginSchema = ValidateSchema.object({
  email: ValidateSchema.string().email().toLowerCase().trim(),
  password: ValidateSchema.string().min(1),
  captchaId: ValidateSchema.string().uuid().optional(),
  captchaValue: ValidateSchema.string().min(1).optional(),
});

export const approveVendorSchema = ValidateSchema.object({
  subscriptionFee: ValidateSchema.number().positive(),
});

export const rejectVendorSchema = ValidateSchema.object({
  rejectionRemarks: ValidateSchema.string().min(1).optional(),
});

export const updateVendorStatusSchema = ValidateSchema.object({
  status: ValidateSchema.string().min(1),
});

export const superAdminUpdateProfileSchema = ValidateSchema.object({
  firstName: ValidateSchema.string().optional().nullable(),
  lastName: ValidateSchema.string().optional().nullable(),
  phone: ValidateSchema.string().max(10).optional().nullable(),
});
