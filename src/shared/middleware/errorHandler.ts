import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';

export function errorHandler(err: Error & { status?: number; statusCode?: number }, req: Request, res: Response, _next: NextFunction) {
  logger.error(err.message, { stack: err.stack, path: req.path });

  const rawStatus = err.status || err.statusCode;
  const status = (rawStatus && rawStatus >= 100 && rawStatus < 1000) ? rawStatus : 500;
  res.status(status).json({
    success: false,
    message: err.message || 'Internal server error',
  });
}
