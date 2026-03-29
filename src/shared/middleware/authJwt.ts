import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { TokenPayload } from '../types/request';
import { ERROR_MESSAGES } from '../constants';

export function authJwt(req: Request, res: Response, next: NextFunction) {
  console.log('[AUTH_JWT] called for:', req.method, req.path);
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    res.status(401).json({ success: false, message: ERROR_MESSAGES.ACCESS_TOKEN_REQUIRED });
    return;
  }

  try {
    req.user = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    next();
  } catch {
    res.status(403).json({ success: false, message: ERROR_MESSAGES.INVALID_TOKEN });
  }
}

export function optionalAuthJwt(req: Request, res: Response, next: NextFunction) {
  console.log('[OPTIONAL_AUTH_JWT] called for:', req.method, req.path);
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return next();
  }

  try {
    req.user = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    next();
  } catch {
    // Treat invalid tokens on optional routes as unauthenticated rather than erroring
    next();
  }
}

export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ success: false, message: ERROR_MESSAGES.AUTH_REQUIRED });
      return;
    }
    if (!roles.includes(req.user.role)) {
      res.status(403).json({ success: false, message: ERROR_MESSAGES.INSUFFICIENT_PERMISSIONS });
      return;
    }
    next();
  };
}
