import { z } from 'zod';

export const createCourseSchema = z.object({
  name: z.string().min(3, 'Course name must be at least 3 characters'),
  content: z.string().min(10, 'Description must be at least 10 characters'),
  fee: z.number().nonnegative('Fee cannot be negative'),
  duration: z.string().min(1, 'Duration is required'),
  category: z.string().min(1, 'Category is required'),
  subcategory: z.string().min(1, 'Subcategory is required'),
  schedule: z.string().optional().or(z.literal('')),
  thumbnailUrl: z.string().optional().or(z.literal('')),
  chapters: z.array(z.any()).optional(),
  materials: z.array(z.any()).optional(),
  mcqs: z.array(z.any()).optional(),
  eligibility: z.string().optional(),
  departmentId: z.string().optional(),
  durationDays: z.union([z.number(), z.string()]).optional().nullable(),
  minAge: z.union([z.number(), z.string()]).optional().nullable(),
  maxStudents: z.union([z.number(), z.string()]).optional().nullable(),
  trainingMode: z.string().optional(),
  // Offline mode location fields
  spotName: z.string().optional(),
  spotDescription: z.string().optional(),
  locationAddress: z.string().optional(),
  locationCity: z.string().optional(),
  locationState: z.string().optional(),
  locationZipCode: z.string().optional(),
  trainingLocationId: z.string().optional(),
});

export const updateCourseSchema = createCourseSchema.partial();
