import { z as ValidateSchema } from 'zod';

const email = ValidateSchema.string().email().toLowerCase().trim();
const password = ValidateSchema.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/);

export const studentRegisterSchema = ValidateSchema.object({
  name: ValidateSchema.string().min(2).trim(),
  email,
  phone: ValidateSchema.string().min(7), // Relaxed for general numbers, + symbols etc
  password,
  vendorId: ValidateSchema.string().uuid().optional(),
  courseId: ValidateSchema.string().uuid().optional(),
  isPayLater: ValidateSchema.boolean().optional(),
  dateOfBirth: ValidateSchema.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  address: ValidateSchema.string().min(1).trim().optional(),
});

export const studentLoginSchema = ValidateSchema.object({
  email,
  password: ValidateSchema.string().min(1),
});
