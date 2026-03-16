import { z } from 'zod';

export const sendReminderSchema = z.object({
  enrollmentId: z.string().uuid('Invalid enrollment ID format'),
});
