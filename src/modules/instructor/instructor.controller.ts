import { Request, Response } from 'express';
import { InstructorService } from './instructor.service';
import { VendorService } from '../vendor/vendor.service';
import { asyncHandler, success } from '../../shared/utils/response';
import { verifyCaptcha } from '../../shared/utils/captcha';

const service = new InstructorService();
const vendorService = new VendorService();

export class InstructorController {
  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.user!;
    const data = await vendorService.getProfile(userId);
    return res.json(success(data));
  });

  updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.user!;
    const data = await vendorService.updateProfile(userId, req.body);
    return res.json(success(data, 'Profile updated'));
  });
  getDashboardStats = asyncHandler(async (req: Request, res: Response) => {
    const { userId, tenantId, branchId } = (req as any).user;
    const stats = await service.getStats(userId, tenantId, branchId);
    return res.json(success(stats, 'Instructor stats retrieved successfully'));
  });

  getDepartmentStaff = asyncHandler(async (req: Request, res: Response) => {
    const { departmentId } = (req as any).user;
    if (!departmentId) {
        return res.json(success([], 'No department assigned'));
    }
    const staff = await service.getMyDepartmentStaff(departmentId);
    return res.json(success(staff, 'Department staff retrieved successfully'));
  });

  createInstructor = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role } = (req as any).user;
    
    // If Branch Admin, force their own branchId
    const effectiveBranchId = role === 'BRANCH_ADMIN' ? branchId : req.body.branchId;
    
    const instructor = await service.createInstructor({ 
        ...req.body, 
        tenantId, 
        branchId: effectiveBranchId,
        createdBy: (req as any).user.userId
    });
    return res.status(201).json(success(instructor, 'Instructor created successfully'));
  });

  updateInstructor = asyncHandler(async (req: Request, res: Response) => {
    const { id } = req.params;
    const instructor = await service.updateInstructor(id as string, req.body);
    return res.json(success(instructor, 'Instructor updated successfully'));
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const { captchaId, captchaValue, ...loginBody } = req.body;
    if (!loginBody.branchId && !verifyCaptcha(captchaId, captchaValue)) {
      return res.status(400).json({ success: false, message: 'Invalid CAPTCHA. Please try again.' });
    }
    const result = await service.login(loginBody);
    return res.json(success(result, 'Instructor logged in successfully'));
  });

  resetPassword = asyncHandler(async (req: Request, res: Response) => {
    const id = req.params.id as string;
    const { password } = req.body;
    if (!password) throw Object.assign(new Error('Password is required'), { status: 400 });
    await service.resetPassword(id, password);
    return res.json(success(null, 'Instructor password reset successfully'));
  });

  switchBranch = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = (req as any).user;
    const { branchId } = req.body;
    if (!branchId) throw Object.assign(new Error('branchId is required'), { status: 400 });
    const result = await service.switchBranch(userId, branchId);
    return res.json(success(result, 'Branch switched successfully'));
  });

  getMyRosters = asyncHandler(async (req: Request, res: Response) => {
    const { userId, branchId } = (req as any).user;
    const rosters = await service.getMyRosters(userId, branchId);
    return res.json(success(rosters, 'Instructor rosters retrieved successfully'));
  });

  getMyStudents = asyncHandler(async (req: Request, res: Response) => {
    const { userId, branchId } = (req as any).user;
    const students = await service.getMyStudents(userId, branchId);
    return res.json(success(students, 'Students retrieved successfully'));
  });

  getBranchStaff = asyncHandler(async (req: Request, res: Response) => {
    const { branchId } = req.user!;
    if (!branchId) throw Object.assign(new Error('Branch context required'), { status: 400 });
    const staff = await service.getBranchStaffForCourse(branchId);
    return res.json(success(staff, 'Branch staff retrieved'));
  });
}
