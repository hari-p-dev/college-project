import { z } from 'zod';

export const createRosterSchema = z.object({
    courseId: z.string().min(1, 'Course ID is required'),
    name: z.string().min(1, 'Roster name is required'),
    branchId: z.string().optional().nullable(),
    type: z.enum(['WEEKLY', 'ONE_TIME']).optional(),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    schedules: z.array(z.object({
        days: z.array(z.string()).min(1, 'At least one day is required'),
        startTime: z.string().min(1, 'Start time is required'),
        endTime: z.string().min(1, 'End time is required'),
    })).min(1, 'At least one schedule slot is required'),
    sections: z.array(z.object({
        sectionName: z.string().min(1, 'Section name is required'),
        instructorId: z.string().optional().nullable(),
        instructorName: z.string().optional().nullable(),
    })).min(1, 'At least one section is required'),
});

export const updateRosterSchema = z.object({
    courseId: z.string().optional(),
    name: z.string().optional(),
    branchId: z.string().optional().nullable(),
    type: z.enum(['WEEKLY', 'ONE_TIME']).optional(),
    startDate: z.string().optional().nullable(),
    endDate: z.string().optional().nullable(),
    schedules: z.array(z.object({
        days: z.array(z.string()).min(1, 'At least one day is required'),
        startTime: z.string().min(1, 'Start time is required'),
        endTime: z.string().min(1, 'End time is required'),
    })).optional(),
    sections: z.array(z.object({
        sectionName: z.string().min(1, 'Section name is required'),
        instructorId: z.string().optional().nullable(),
        instructorName: z.string().optional().nullable(),
    })).optional(),
    status: z.enum(['ACTIVE', 'COMPLETED']).optional(),
});
