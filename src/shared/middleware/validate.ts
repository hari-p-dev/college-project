import { Request, Response, NextFunction } from 'express';
import { ZodSchema } from 'zod';

export const validate = (schema: ZodSchema) => (req: Request, res: Response, next: NextFunction) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    const errors = result.error.issues.map((e) => `${e.path.join('.')}: ${e.message}`);
    console.error('[VALIDATION ERROR]', errors, 'BODY:', req.body);
    res.status(400).json({ success: false, message: 'Validation failed', errors });
    return;
  }
  req.body = result.data;
  next();
};
