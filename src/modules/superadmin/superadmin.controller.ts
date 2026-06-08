import { Request, Response } from 'express';
import { SuperAdminService } from './superadmin.service';
import { success, asyncHandler } from '../../shared/utils/response';
import { verifyCaptcha } from '../../shared/utils/captcha';

const service = new SuperAdminService();

export class SuperAdminController {
  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password, captchaId, captchaValue } = req.body;
    if (!verifyCaptcha(captchaId, captchaValue)) {
      return res.status(400).json({ success: false, message: 'Invalid CAPTCHA. Please try again.' });
    }
    const data = await service.login(email, password);
    res.json(success(data, 'Login successful'));
  });

  getVendors = asyncHandler(async (req: Request, res: Response) => {
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const vendors = await service.getVendors(status);
    res.json(success(vendors));
  });

  getStats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await service.getStats();
    res.json(success(stats));
  });

  approveVendor = asyncHandler(async (req: Request, res: Response) => {
    const vendor = await service.approveVendor(String(req.params.id), req.body.subscriptionFee);
    res.json(success(vendor, 'Vendor approved successfully'));
  });

  rejectVendor = asyncHandler(async (req: Request, res: Response) => {
    const vendor = await service.rejectVendor(String(req.params.id), req.body.rejectionRemarks);
    res.json(success(vendor, 'Vendor rejected'));
  });

  getVendorById = asyncHandler(async (req: Request, res: Response) => {
    const vendor = await service.getVendorById(String(req.params.id));
    res.json(success(vendor));
  });

  updateVendorStatus = asyncHandler(async (req: Request, res: Response) => {
    const { status } = req.body;
    const vendor = await service.updateVendorStatus(String(req.params.id), status);
    res.json(success(vendor, `Vendor status updated to ${status}`));
  });

  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getProfile(req.user!.userId);
    res.json(success(data));
  });

  updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.updateProfile(req.user!.userId, req.body);
    res.json(success(data, 'Profile updated successfully'));
  });

  setupVendorBilling = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.setupVendorBilling(String(req.params.id));
    res.json(success(data, 'Vendor billing set up on Stripe'));
  });

  cancelVendorBilling = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.cancelVendorBilling(String(req.params.id));
    res.json(success(data, 'Vendor subscription canceled'));
  });

  getVendorBillingStatus = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getVendorBillingStatus(String(req.params.id));
    res.json(success(data));
  });
  getSubscriptions = asyncHandler(async (_req: Request, res: Response) => {
    const data = await service.getSubscriptions();
    res.json(success(data));
  });

  sendBillingReminder = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.sendBillingReminder(String(req.params.id));
    res.json(success(data, data.message));
  });

  deleteVendor = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.deleteVendor(String(req.params.id));
    res.json(success(data, data.message));
  });

  getPendingCourses = asyncHandler(async (_req: Request, res: Response) => {
    const courses = await service.getPendingCourses();
    res.json(success(courses));
  });

  getPendingBranches = asyncHandler(async (_req: Request, res: Response) => {
    const branches = await service.getPendingBranches();
    res.json(success(branches));
  });

  approveBranch = asyncHandler(async (req: Request, res: Response) => {
    const branch = await service.approveBranch(String(req.params.id));
    res.json(success(branch, 'Branch approved successfully'));
  });

  rejectBranch = asyncHandler(async (req: Request, res: Response) => {
    const branch = await service.rejectBranch(String(req.params.id), req.body.rejectionRemarks);
    res.json(success(branch, 'Branch rejected'));
  });

  getAllBranches = asyncHandler(async (_req: Request, res: Response) => {
    try {
      const branches = await service.getAllBranches();
      res.json(success(branches));
    } catch (err: any) {
      console.error('[SuperAdminController] getAllBranches error:', err);
      throw err;
    }
  });

  updateBranchStatus = asyncHandler(async (req: Request, res: Response) => {
    const { status } = req.body;
    const branch = await service.updateBranchStatus(String(req.params.id), status);
    res.json(success(branch, `Branch status updated to ${status}`));
  });

  getAllCourses = asyncHandler(async (req: Request, res: Response) => {
    const { search, status, tenantId, isActive } = req.query;
    const courses = await service.getAllCourses({ search: search as string, status: status as string, tenantId: tenantId as string, isActive: isActive as string });
    res.json(success(courses));
  });

  toggleCourseActive = asyncHandler(async (req: Request, res: Response) => {
    const { remarks } = req.body;
    const course = await service.toggleCourseActive(String(req.params.id), remarks);
    res.json(success(course, `Course ${course.isActive ? 'activated' : 'deactivated'} successfully`));
  });
}
