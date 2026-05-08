export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
  tenantId?: string;
  branchId?: string;
  departmentId?: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: TokenPayload;
      tenantId?: string;
      departmentId?: string;
    }
  }
}
