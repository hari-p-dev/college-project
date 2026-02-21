import { z as ValidateSchema } from 'zod';

const email = ValidateSchema.string().email().toLowerCase().trim();
const password = ValidateSchema.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/);

export const vendorRegisterSchema = ValidateSchema.object({
  vendorName: ValidateSchema.string().min(2).trim(),
  vendorEmail: email,
  vendorPhone: ValidateSchema.string().regex(/^\d{10}$/),
  vendorAddress: ValidateSchema.string().min(5).trim(),
  vendorUserName: ValidateSchema.string().min(2).trim(),
  vendorUserEmail: email,
  vendorUserPhone: ValidateSchema.string().regex(/^\d{10}$/).optional(),
  password,
});

export const vendorLoginSchema = ValidateSchema.object({
  email,
  password: ValidateSchema.string().min(1),
});
