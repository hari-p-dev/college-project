import { Request, Response, NextFunction } from 'express';

export const success = (data: any, message = 'Success') => ({
  success: true,
  message,
  data,
});

export const error = (message: string, code: number) => ({
  success: false,
  message,
  code,
});

export const asyncHandler =
  <Req extends Request>(fn: (req: Req, res: Response, next: NextFunction) => Promise<any>) =>
  (req: Req, res: Response, next: NextFunction): void => {
    fn(req, res, next).catch(next);
  };
