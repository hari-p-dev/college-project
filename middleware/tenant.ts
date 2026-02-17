import { Request, Response, NextFunction } from 'express';

// Inject tenantId from authenticated user
export function injectTenant(req: Request, res: Response, next: NextFunction) {
  if (!req.user) {
    res.status(401).json({ success: false, error: 'Authentication required' });
    return;
  }

  // Super admin has no tenant restriction
  if (req.user.role === 'SUPER_ADMIN') {
    req.tenantId = undefined;
  } else {
    // All other roles must have tenantId
    if (!req.user.tenantId) {
      res.status(403).json({ success: false, error: 'No tenant associated with user' });
      return;
    }
    req.tenantId = req.user.tenantId;
  }

  next();
}

// Validate tenant access (for specific tenant operations)
export function validateTenantAccess(req: Request, res: Response, next: NextFunction) {
  const { tenantId } = req.params;

  if (!req.user) {
    res.status(401).json({ success: false, error: 'Authentication required' });
    return;
  }

  // Super admin can access any tenant
  if (req.user.role === 'SUPER_ADMIN') {
    next();
    return;
  }

  // Other users can only access their own tenant
  if (req.user.tenantId !== tenantId) {
    res.status(403).json({ success: false, error: 'Access denied to this tenant' });
    return;
  }

  next();
}
