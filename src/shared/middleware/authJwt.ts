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

/**
 * Blocks vendor API access if their subscription is past_due or canceled.
 * Only activates once billing has been set up (stripeSubscriptionId exists).
 * Login and billing portal routes are excluded from this check.
 */
export function requireActiveSubscription(req: Request, res: Response, next: NextFunction) {
  import('../../db/prisma').then(({ default: prisma }) => {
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
      .catch(() => next());
  });
}

/**
 * Blocks branch-level access if the branch is not ACTIVE.
 */
export function requireActiveBranch(req: Request, res: Response, next: NextFunction) {
  import('../../db/prisma').then(({ default: prisma }) => {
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
      .catch(() => next());
  });
}
