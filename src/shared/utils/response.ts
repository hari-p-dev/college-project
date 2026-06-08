import { Request, Response, NextFunction } from 'express';

export const success = (data: unknown, message = 'Success', meta?: Record<string, unknown>) => ({
  success: true,
  message,
  data,
  ...meta,
});

export const error = (message: string, code: number) => ({
  success: false,
  message,
  code,
});

export const asyncHandler =
  <Req extends Request>(fn: (req: Req, res: Response, next: NextFunction) => Promise<unknown>) =>
  (req: Req, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
