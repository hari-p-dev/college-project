import { z } from 'zod';

export const createCourseSchema = z.object({
    name: z.string().min(3),
    fee: z.number().positive(),
});
