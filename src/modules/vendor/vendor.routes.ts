import { Router } from 'express';
import { VendorController } from './vendor.controller';
import { InstructorApplicationService } from '../instructor/instructor-application.service';
import { authJwt, requireRole, requireActiveSubscription } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { vendorRegisterSchema, vendorLoginSchema, vendorUpdateProfileSchema } from './vendor.validation';
import { asyncHandler, success } from '../../shared/utils/response';

const router = Router();
const ctrl = new VendorController();
const appService = new InstructorApplicationService();

// Public routes — no subscription check
router.post('/register', validate(vendorRegisterSchema), ctrl.register);
router.post('/login', validate(vendorLoginSchema), ctrl.login);

// Billing routes — auth + role required but NO subscription gate (vendors need this even when blocked)
router.get('/billing/portal', authJwt, requireRole('VENDOR'), ctrl.getBillingPortal);
router.get('/billing/checkout', authJwt, requireRole('VENDOR'), ctrl.getCheckoutUrl);
router.get('/billing/verify', authJwt, requireRole('VENDOR'), ctrl.verifySession);
router.post('/billing/cancel', authJwt, requireRole('VENDOR'), ctrl.cancelPayment);

// Protected routes — requires auth AND active subscription
router.get('/profile', authJwt, requireActiveSubscription, ctrl.getProfile);
router.patch('/profile', authJwt, requireActiveSubscription, validate(vendorUpdateProfileSchema), ctrl.updateProfile);
router.get('/dashboard', authJwt, requireActiveSubscription, ctrl.getDashboard);
router.get('/instructors', authJwt, requireActiveSubscription, ctrl.getInstructors);

// Instructor application management
router.get('/instructor-applications', authJwt, requireActiveSubscription, asyncHandler(async (req, res) => {
  const { tenantId } = req.user!;
  const { status } = req.query;
  const apps = await appService.getApplications(tenantId!, status as string);
  res.json(success(apps, 'Applications retrieved'));
}));

router.get('/instructor-applications/:id', authJwt, requireActiveSubscription, asyncHandler(async (req, res) => {
  const app = await appService.getApplicationById(req.params.id as string);
  res.json(success(app, 'Application retrieved'));
}));

router.patch('/instructor-applications/:id/approve', authJwt, requireActiveSubscription, asyncHandler(async (req, res) => {
  const { branchId, departmentId } = req.body;
  if (!branchId || !departmentId) throw Object.assign(new Error('branchId and departmentId are required'), { status: 400 });
  const result = await appService.approve(req.params.id as string, { branchId, departmentId });
  res.json(success(result, 'Application approved'));
}));

router.patch('/instructor-applications/:id/reject', authJwt, requireActiveSubscription, asyncHandler(async (req, res) => {
  const { rejectionRemarks } = req.body;
  if (!rejectionRemarks) throw Object.assign(new Error('Rejection remarks are required'), { status: 400 });
  const result = await appService.reject(req.params.id as string, rejectionRemarks);
  res.json(success(result, 'Application rejected'));
}));

export default router;
