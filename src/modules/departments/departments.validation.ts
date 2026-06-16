import { z } from 'zod';

export const createDepartmentSchema = z.object({
  branchId: z.string().uuid(),
  deptCode: z.string().min(2).max(20).trim(),
  managerName: z.string().min(2).trim(),
  phone: z.string().max(10).optional(),
  email: z.string().email().optional().or(z.literal('')),
  location: z.string().min(2).trim(),
});

export const updateDepartmentSchema = z.object({
  deptCode: z.string().min(2).max(20).trim().optional(),
  managerName: z.string().min(2).trim().optional(),
  phone: z.string().max(10).optional(),
  email: z.string().email().optional().or(z.literal('')),
  location: z.string().min(2).trim().optional(),
  status: z.enum(['ACTIVE', 'INACTIVE']).optional(),
});
