import { z } from 'zod';

export const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(6),
    captchaId: z.string().uuid().optional(),
    captchaValue: z.string().min(1).optional(),
});
