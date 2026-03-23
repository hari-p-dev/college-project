import { z as ValidateSchema } from 'zod';

export const superAdminLoginSchema = ValidateSchema.object({
  email: ValidateSchema.string().email().toLowerCase().trim(),
  password: ValidateSchema.string().min(1),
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
  firstName: ValidateSchema.string().min(2).optional(),
  lastName: ValidateSchema.string().min(2).optional(),
  phone: ValidateSchema.string().regex(/^\d{10}$/).optional().or(ValidateSchema.literal('')),
});
