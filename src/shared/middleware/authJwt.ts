import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { TokenPayload } from '../types/request';
import { ERROR_MESSAGES } from '../constants';
import prisma from '../../db/prisma';

export async function authJwt(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    res.status(401).json({ success: false, message: ERROR_MESSAGES.ACCESS_TOKEN_REQUIRED });
    return;
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    
    // Fetch latest user status and role from database
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { role: true, status: true }
    });

    if (!dbUser) {
      res.status(403).json({ success: false, message: 'User not found' });
      return;
    }

    if (dbUser.status !== 'ACTIVE') {
      res.status(403).json({ success: false, message: 'User account is inactive' });
      return;
    }

    // If role has changed, generate a new token and send it in the headers
    if (decoded.role !== dbUser.role) {
      const payload = { ...decoded };
      delete (payload as any).iat;
      delete (payload as any).exp;
      delete (payload as any).nbf;

      const newToken = jwt.sign(
        { ...payload, role: dbUser.role },
        env.JWT_SECRET,
        { expiresIn: '7d' }
      );
      res.setHeader('X-Refresh-Token', newToken);
      res.setHeader('Access-Control-Expose-Headers', 'X-Refresh-Token');
    }

    req.user = {
      ...decoded,
      role: dbUser.role
    };
    next();
  } catch {
    res.status(403).json({ success: false, message: ERROR_MESSAGES.INVALID_TOKEN });
  }
}

export async function optionalAuthJwt(req: Request, res: Response, next: NextFunction) {
  const token = req.headers.authorization?.split(' ')[1];

  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: { role: true, status: true }
    });

    if (dbUser && dbUser.status === 'ACTIVE') {
      if (decoded.role !== dbUser.role) {
        const payload = { ...decoded };
        delete (payload as any).iat;
        delete (payload as any).exp;
        delete (payload as any).nbf;

        const newToken = jwt.sign(
          { ...payload, role: dbUser.role },
          env.JWT_SECRET,
          { expiresIn: '7d' }
        );
        res.setHeader('X-Refresh-Token', newToken);
        res.setHeader('Access-Control-Expose-Headers', 'X-Refresh-Token');
      }

      req.user = {
        ...decoded,
        role: dbUser.role
      };
    }
    next();
  } catch {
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

export function requireActiveSubscription(req: Request, res: Response, next: NextFunction) {
  const tenantId = req.user?.tenantId;
  if (!tenantId) return next();

  prisma.tenant.findUnique({ where: { id: tenantId }, select: { subscriptionStatus: true } })
    .then(tenant => {
      if (!tenant) return next();

      const blockedStatuses = ['pending_payment', 'past_due', 'canceled'];
      if (tenant.subscriptionStatus && blockedStatuses.includes(tenant.subscriptionStatus)) {
        res.status(402).json({
          success: false,
          message: tenant.subscriptionStatus === 'pending_payment'
            ? 'Payment required. Please complete your subscription setup to access the dashboard.'
            : `Your subscription is ${tenant.subscriptionStatus}. Please update your billing to continue.`,
          subscriptionStatus: tenant.subscriptionStatus,
        });
        return;
      }
      next();
    })
    .catch(() => {
      res.status(503).json({ success: false, message: 'Service temporarily unavailable. Please try again.' });
    });
}

export function requireActiveBranch(req: Request, res: Response, next: NextFunction) {
  const branchId = req.user?.branchId;
  if (!branchId) return next();

  prisma.branch.findUnique({ where: { id: branchId }, select: { status: true } })
    .then(branch => {
      if (!branch) return next();

      if (branch.status !== 'ACTIVE') {
        res.status(403).json({
          success: false,
          message: `Your branch status is ${branch.status}. Access is restricted until approved by Super Admin.`,
          status: branch.status,
        });
        return;
      }
      next();
    })
    .catch(() => {
      res.status(503).json({ success: false, message: 'Service temporarily unavailable. Please try again.' });
    });
}
