import { z as ValidateSchema } from 'zod';

const email = ValidateSchema.string().email().toLowerCase().trim();
const password = ValidateSchema.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/);

export const studentRegisterSchema = ValidateSchema.object({
  name: ValidateSchema.string().min(2).trim(),
  email,
  phone: ValidateSchema.string().min(7),
  password,
  vendorId: ValidateSchema.string().uuid().optional(),
  courseId: ValidateSchema.string().uuid().optional(),
  isPayLater: ValidateSchema.boolean().optional(),

  // Additional fields from frontend
  middleName: ValidateSchema.string().optional(),
  dateOfBirth: ValidateSchema.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  gender: ValidateSchema.string().optional(),
  address: ValidateSchema.string().min(1).trim().optional(),
  city: ValidateSchema.string().optional(),
  state: ValidateSchema.string().optional(),
  zipCode: ValidateSchema.string().min(1, 'Zip code is required'),
  emergencyPhone: ValidateSchema.string().optional(),
  medicalConditions: ValidateSchema.string().optional(),
  howHeardAboutUs: ValidateSchema.string().optional(),
  studentNotes: ValidateSchema.string().optional(),
});

export const studentLoginSchema = ValidateSchema.object({
  email,
  password: ValidateSchema.string().min(1),
});

/**
 * Strict whitelist for PATCH /student/profile.
 * Only allows fields a student should be permitted to update.
 * Prevents mass-assignment of sensitive fields (tenantId, userId, role, etc.)
 */
export const studentUpdateProfileSchema = ValidateSchema.object({
  firstName: ValidateSchema.string().min(1, 'First name is required'),
  middleName: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
  lastName: ValidateSchema.string().min(1, 'Last name is required'),
  phone: ValidateSchema.string().min(7, 'Phone number is required'),
  studentProfile: ValidateSchema.object({
    dateOfBirth: ValidateSchema.string().min(1, 'Date of birth is required'),
    address: ValidateSchema.string().min(1, 'Address is required'),
    city: ValidateSchema.string().min(1, 'City is required'),
    state: ValidateSchema.string().min(1, 'State is required'),
    zipCode: ValidateSchema.string().min(1, 'ZIP code is required'),
    gender: ValidateSchema.string().min(1, 'Gender is required'),
    emergencyPhone: ValidateSchema.string().min(1, 'Emergency phone is required'),
    medicalConditions: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    howHeardAboutUs: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    studentNotes: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
  }),
});
