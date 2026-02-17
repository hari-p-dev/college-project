import { z } from 'zod';

// Email validation
export const emailSchema = z
  .string()
  .email('Invalid email format')
  .toLowerCase()
  .trim();

// Password validation (min 8 chars, 1 uppercase, 1 lowercase, 1 number)
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

// Phone validation (10 digits)
export const phoneSchema = z
  .string()
  .regex(/^\d{10}$/, 'Phone must be 10 digits')
  .optional();

// Admin registration schema
export const adminRegisterSchema = z.object({
  // School info
  schoolName: z.string().min(2, 'School name must be at least 2 characters').trim(),
  schoolEmail: emailSchema,
  schoolPhone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
  schoolAddress: z.string().min(5, 'Address must be at least 5 characters').trim(),
  
  // Admin info
  adminName: z.string().min(2, 'Admin name must be at least 2 characters').trim(),
  adminEmail: emailSchema,
  adminPhone: phoneSchema,
  password: passwordSchema,
});

// Admin login schema
export const adminLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

// Student registration schema
export const studentRegisterSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters').trim(),
  email: emailSchema,
  phone: z.string().regex(/^\d{10}$/, 'Phone must be 10 digits'),
  password: passwordSchema,
  tenantId: z.string().uuid('Invalid school ID'),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD format').optional(),
  address: z.string().min(5, 'Address must be at least 5 characters').trim().optional(),
});

// Student login schema
export const studentLoginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

// Validation helper
export const validate = <T>(schema: z.ZodSchema<T>, data: unknown): { success: true; data: T } | { success: false; errors: string[] } => {
  const result = schema.safeParse(data);
  
  if (result.success) {
    return { success: true, data: result.data };
  }
  
  const errors = result.error.issues.map((err: any) => `${err.path.join('.')}: ${err.message}`);
  return { success: false, errors };
};
