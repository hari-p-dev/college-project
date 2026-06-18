import { z } from 'zod';

export const registerSessionSchema = z.object({
  lessonId: z.string().uuid(),
});

export const startSessionSchema = z.object({
  browserInfo: z.string().optional(),
});

export const logViolationSchema = z.object({
  type: z.enum([
    'TAB_SWITCH',
    'FULLSCREEN_EXIT',
    'WINDOW_BLUR',
    'FACE_ABSENT',
    'MULTIPLE_FACES',
    'CLIPBOARD_USE',
    'DEVTOOLS_OPEN',
    'PRINT_ATTEMPT',
    'KEYBOARD_SHORTCUT',
    'GAZE_AWAY',
  ]),
  details: z.string().optional(),
});

export const saveSnapshotSchema = z.object({
  imageBase64: z
    .string()
    .min(1)
    .refine((v) => v.startsWith('data:image/'), {
      message: 'Must be a base64 image data URL',
    }),
  triggerType: z.enum(['PERIODIC', 'VIOLATION']).default('PERIODIC'),
});

export const submitExamSchema = z.object({
  answers: z.record(z.string(), z.union([z.string(), z.number()])),
  timeElapsedSecs: z.number().int().min(0).optional(),
});

export const reviewSessionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'REQUEST_RETAKE']),
  notes: z.string().optional(),
});
