import { z } from 'zod';

const email = z.string().email().toLowerCase().trim();
const password = z.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/);

export const studentRegisterSchema = z.object({
  name: z.string().min(2).trim(),
  email,
  phone: z.string().regex(/^\d{10}$/),
  password,
  vendorId: z.string().uuid(),
  dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  address: z.string().min(5).trim().optional(),
});

export const studentLoginSchema = z.object({
  email,
  password: z.string().min(1),
});
