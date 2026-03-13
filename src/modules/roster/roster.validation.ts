import { z } from 'zod';

export const createRosterSchema = z.object({
    courseId: z.string().min(1, 'Course ID is required'),
    name: z.string().min(1, 'Roster name is required'),
    branchName: z.string().optional().nullable(),
    days: z.array(z.string()).min(1, 'At least one day is required'),
    startTime: z.string().min(1, 'Start time is required'),
    endTime: z.string().min(1, 'End time is required'),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    sections: z.array(z.object({
        sectionName: z.string().min(1, 'Section name is required'),
        instructorId: z.string().optional().nullable(),
        instructorName: z.string().optional().nullable(),
    })).min(1, 'At least one section is required'),
});

export const updateRosterSchema = z.object({
    courseId: z.string().optional(),
    name: z.string().optional(),
    branchName: z.string().optional().nullable(),
    days: z.array(z.string()).optional(),
    startTime: z.string().optional(),
    endTime: z.string().optional(),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    sections: z.array(z.object({
        sectionName: z.string(),
        instructorId: z.string().optional().nullable(),
        instructorName: z.string().optional().nullable(),
    })).optional(),
    status: z.enum(['ACTIVE', 'COMPLETED']).optional(),
});
