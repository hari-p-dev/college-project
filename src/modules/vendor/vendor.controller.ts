import { Request, Response } from 'express';
import { VendorService } from './vendor.service';
import { success, asyncHandler } from '../../shared/utils/response';
import { verifyCaptcha } from '../../shared/utils/captcha';

const service = new VendorService();

export class VendorController {
  checkEmail = asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.query;
    if (!email || typeof email !== 'string') {
      throw Object.assign(new Error('Email query parameter is required'), { status: 400 });
    }
    const result = await service.checkEmailExists(email);
    res.json(success(result));
  });

  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await service.register(req.body);
    res.status(201).json(success(result, 'Vendor registered. Awaiting super admin approval.'));
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password, captchaId, captchaValue } = req.body;
    if (!verifyCaptcha(captchaId, captchaValue)) {
      return res.status(400).json({ success: false, message: 'Invalid CAPTCHA. Please try again.' });
    }
    const data = await service.login(email, password);
    res.json(success(data, 'Login successful'));
  });

  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getProfile(req.user!.userId);
    res.json(success(data));
  });

  getDashboard = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role, userId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    
    // If Branch Admin, force their own branchId. If Vendor, use query branchId or null for global.
    const effectiveBranchId = role === 'BRANCH_ADMIN' ? branchId : (req.query.branchId as string);
    const createdBy = role === 'BRANCH_ADMIN' ? userId : undefined;
    
    console.log('[Dashboard]', { role, userId, tenantId, branchId, effectiveBranchId, createdBy });
    
    const data = await service.getDashboard(tenantId, effectiveBranchId, createdBy);
    res.json(success(data));
  });

  getInstructors = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    
    // If Branch Admin, force their own branchId. If Vendor, only filter if branchId is in query.
    const effectiveBranchId = role === 'BRANCH_ADMIN' ? branchId : (req.query.branchId as string);
    
    const data = await service.getInstructors(tenantId, effectiveBranchId);
    res.json(success(data));
  });

  updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.updateProfile(req.user!.userId, req.body);
    res.json(success(data, 'Profile updated successfully'));
  });

  getBillingPortal = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const data = await service.getBillingPortal(tenantId);
    res.json(success(data));
  });

  getCheckoutUrl = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const data = await service.getCheckoutUrl(tenantId);
    if ((data as any).alreadyActive) {
      res.json(success(data, 'Subscription already active'));
    } else {
      res.json(success(data));
    }
  });

  verifySession = asyncHandler(async (req: Request, res: Response) => {
    const { sessionId } = req.query;
    if (!sessionId) throw Object.assign(new Error('Session ID required'), { status: 400 });
    const { tenantId } = req.user!;
    const result = await service.verifySession(sessionId as string, tenantId!);
    res.json(success(result));
  });

  cancelPayment = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const result = await service.cancelSubscription(tenantId);
    res.json(success(result, 'Subscription cancelled'));
  });
}
