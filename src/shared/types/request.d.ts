export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  tenantId?: string;
  branchId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
      tenantId?: string;
    }
  }
}
