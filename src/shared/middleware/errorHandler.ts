import { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger';
import { env } from '../config/env';

export function errorHandler(err: Error & { status?: number; statusCode?: number }, req: Request, res: Response, _next: NextFunction) {
  console.error('[ErrorHandler] Caught error:', err);
  logger.error(err.message, { stack: err.stack, path: req.path });

  const rawStatus = err.status || err.statusCode;
  const status = (rawStatus && rawStatus >= 100 && rawStatus < 1000) ? rawStatus : 500;

  const message = status >= 500 && env.NODE_ENV === 'production'
    ? 'Internal server error'
    : err.message || 'Internal server error';

  res.status(status).json({ success: false, message });
}
