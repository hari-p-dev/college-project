import { z } from 'zod';

const email = z.string().email().toLowerCase().trim();
const password = z
  .string()
  .min(8)
  .regex(/[A-Z]/)
  .regex(/[a-z]/)
  .regex(/[0-9]/);

export const adminRegisterSchema = z.object({
  schoolName: z.string().min(2).trim(),
  schoolEmail: email,
  schoolPhone: z.string().regex(/^\d{10}$/),
  schoolAddress: z.string().min(5).trim(),
  adminName: z.string().min(2).trim(),
  adminEmail: email,
  adminPhone: z.string().regex(/^\d{10}$/).optional(),
  password,
});

export const adminLoginSchema = z.object({
  email,
  password: z.string().min(1),
});
