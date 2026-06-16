import { z as ValidateSchema } from 'zod';

const email = ValidateSchema.string().email().toLowerCase().trim();
const password = ValidateSchema.string().min(8).regex(/[A-Z]/).regex(/[a-z]/).regex(/[0-9]/);

export const studentRegisterSchema = ValidateSchema.object({
  name: ValidateSchema.string().min(2).trim(),
  email,
  phone: ValidateSchema.string().min(7).max(10),
  password,
  vendorId: ValidateSchema.string().uuid().optional().nullable().or(ValidateSchema.literal('')),
  courseId: ValidateSchema.string().uuid().optional().nullable().or(ValidateSchema.literal('')),
  isPayLater: ValidateSchema.boolean().optional(),

  // Additional fields from frontend
  middleName: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  dateOfBirth: ValidateSchema.string()
    .optional()
    .nullable()
    .or(ValidateSchema.literal(''))
    .refine((val) => {
      if (!val) return true;
      const selectedDate = new Date(val);
      if (isNaN(selectedDate.getTime())) return false;
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return selectedDate <= today;
    }, 'Date of birth cannot be in the future'),
  gender: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  address: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  city: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  state: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  zipCode: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  emergencyPhone: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  medicalConditions: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  howHeardAboutUs: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  studentNotes: ValidateSchema.string().optional().nullable().or(ValidateSchema.literal('')),
  role: ValidateSchema.enum(['PARENT']).optional(),
});

export const studentLoginSchema = ValidateSchema.object({
  email,
  password: ValidateSchema.string().min(1),
  captchaId: ValidateSchema.string().uuid().optional(),
  captchaValue: ValidateSchema.string().min(1).optional(),
  requiredRole: ValidateSchema.enum(['STUDENT', 'PARENT']).optional(),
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
  phone: ValidateSchema.string().min(7, 'Phone number is required').max(10),
  studentProfile: ValidateSchema.object({
    dateOfBirth: ValidateSchema.string()
      .min(1, 'Date of birth is required')
      .refine((val) => {
        const selectedDate = new Date(val);
        if (isNaN(selectedDate.getTime())) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return selectedDate <= today;
      }, 'Date of birth cannot be in the future'),
    address: ValidateSchema.string().min(1, 'Address is required'),
    city: ValidateSchema.string().min(1, 'City is required'),
    state: ValidateSchema.string().min(1, 'State is required'),
    zipCode: ValidateSchema.string().min(1, 'ZIP code is required'),
    gender: ValidateSchema.string().min(1, 'Gender is required'),
    emergencyPhone: ValidateSchema.string().min(1, 'Emergency phone is required').max(10),
    medicalConditions: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    howHeardAboutUs: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
    studentNotes: ValidateSchema.string().optional().or(ValidateSchema.literal('')),
  }),
});
