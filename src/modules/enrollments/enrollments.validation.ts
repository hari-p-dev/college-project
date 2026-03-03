import { z } from 'zod';

export const createEnrollmentSchema = z.object({
    studentId: z.string().uuid(),
    courseId: z.string().uuid(),
});
