import { z as ValidateSchema } from 'zod';

const email = ValidateSchema.string().email().toLowerCase().trim();
const password = ValidateSchema.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/);

export const vendorRegisterSchema = ValidateSchema.object({
  // Step 1
  vendorName: ValidateSchema.string().min(2).trim(),
  vendorEmail: email,
  vendorPhone: ValidateSchema.string().regex(/^\d{10}$/),
  vendorAddress: ValidateSchema.string().min(5).trim(),
  description: ValidateSchema.string().optional(),
  operatingHours: ValidateSchema.string().optional(),
  // Step 2
  vendorUserName: ValidateSchema.string().min(2).trim(),
  vendorUserEmail: email,
  vendorUserPhone: ValidateSchema.string().regex(/^\d{10}$/).optional().or(ValidateSchema.literal('')),
  password,
  // Step 3
  branches: ValidateSchema.array(ValidateSchema.object({
    branchName: ValidateSchema.string().min(2),
    managerName: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    address: ValidateSchema.string().min(5),
  })).optional().default([]),
  // Step 5
  websiteUrl: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
  facebookUrl: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
  instagramUrl: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
  whatsappNumber: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
});

export const vendorLoginSchema = ValidateSchema.object({
  email,
  password: ValidateSchema.string().min(1),
});
