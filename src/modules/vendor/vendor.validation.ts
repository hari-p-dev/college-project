import { z as ValidateSchema } from 'zod';

const email = ValidateSchema.string().email('Enter a valid email address').toLowerCase().trim();
const password = ValidateSchema.string().min(6, 'Password must be at least 6 characters').regex(/[A-Z]/, 'Password must contain at least one uppercase letter').regex(/[a-z]/, 'Password must contain at least one lowercase letter').regex(/[0-9]/, 'Password must contain at least one number');

export const vendorRegisterSchema = ValidateSchema.object({
  // Step 1
  vendorName: ValidateSchema.string().min(3, 'School name must be at least 3 characters').trim(),
  vendorEmail: email,
  vendorPhone: ValidateSchema.string().regex(/^\d{10}$/, 'Phone number must be exactly 10 digits'),
  vendorAddress: ValidateSchema.string().min(5, 'Address must be at least 5 characters').trim(),
  description: ValidateSchema.string().optional(),
  operatingHours: ValidateSchema.string().optional(),
  // Step 2
  vendorUserName: ValidateSchema.string().min(1, 'Owner name is required').trim(),
  vendorUserEmail: email,
  vendorUserPhone: ValidateSchema.string().regex(/^\d{10}$/, 'Phone number must be exactly 10 digits').optional().or(ValidateSchema.literal('')),
  password,
  // Step 3
  branches: ValidateSchema.array(ValidateSchema.object({
    branchName: ValidateSchema.string().min(1, 'Branch name is required'),
    managerName: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    address: ValidateSchema.string().min(5, 'Branch address must be at least 5 characters'),
  })).optional().default([]),
  // Step 5
  websiteUrl: ValidateSchema.string().url('Enter a valid URL').optional().or(ValidateSchema.literal('')),
  facebookUrl: ValidateSchema.string().url('Enter a valid URL').optional().or(ValidateSchema.literal('')),
  instagramUrl: ValidateSchema.string().url('Enter a valid URL').optional().or(ValidateSchema.literal('')),
  whatsappNumber: ValidateSchema.string().regex(/^\d{10}$/, 'WhatsApp number must be exactly 10 digits').optional().or(ValidateSchema.literal('')),
});

export const vendorUpdateProfileSchema = ValidateSchema.object({
  firstName: ValidateSchema.string().min(2, 'First name is required').optional(),
  lastName: ValidateSchema.string().min(2, 'Last name is required').optional(),
  phone: ValidateSchema.string().regex(/^\d{10}$/, 'Phone number must be 10 digits').optional().or(ValidateSchema.literal('')),
  tenant: ValidateSchema.object({
    name: ValidateSchema.string().min(3, 'School name must be at least 3 characters').optional(),
    street: ValidateSchema.string().min(5, 'Address must be at least 5 characters').optional(),
    address: ValidateSchema.string().min(5, 'Address must be at least 5 characters').optional(),
    description: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    operatingHours: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    websiteUrl: ValidateSchema.string().url('Enter a valid URL').optional().or(ValidateSchema.literal('')),
    facebookUrl: ValidateSchema.string().url('Enter a valid URL').optional().or(ValidateSchema.literal('')),
    instagramUrl: ValidateSchema.string().url('Enter a valid URL').optional().or(ValidateSchema.literal('')),
    whatsappNumber: ValidateSchema.string().regex(/^\d{10}$/, 'WhatsApp number must be 10 digits').optional().or(ValidateSchema.literal('')),
    branches: ValidateSchema.array(ValidateSchema.object({
      id: ValidateSchema.string().uuid().optional(),
      branchName: ValidateSchema.string().min(1, 'Branch name is required'),
      managerName: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
      address: ValidateSchema.string().min(5, 'Branch address must be at least 5 characters'),
    })).optional(),
  }).transform((data) => {
    const { address, ...rest } = data;
    if (address && !rest.street) {
      return { ...rest, street: address };
    }
    return rest;
  }).optional(),
});

export const vendorLoginSchema = ValidateSchema.object({
  email: ValidateSchema.string().email('Enter a valid email address'),
  password: ValidateSchema.string().min(1, 'Password is required'),
});
