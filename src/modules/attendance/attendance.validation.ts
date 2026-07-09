import { z } from 'zod';

export const submitAttendanceSchema = z.object({
  date: z.string().min(1, 'Date is required'),
  rosterId: z.string().optional(),
  records: z.array(z.object({
    studentId: z.string().min(1),
    status: z.enum(['PRESENT', 'ABSENT', 'LATE', 'EXCUSED']),
    instructorNotes: z.string().optional(),
  })).min(1, 'At least one record is required'),
});

export const updateNotesSchema = z.object({
  studentNotes: z.string().min(1, 'Notes are required'),
});
