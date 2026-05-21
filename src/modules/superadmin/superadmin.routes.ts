import { Router } from 'express';
import { SuperAdminController } from './superadmin.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { superAdminLoginSchema, approveVendorSchema, rejectVendorSchema, updateVendorStatusSchema, superAdminUpdateProfileSchema } from './superadmin.validation';
import { ROLES } from '../../shared/constants';

const router = Router();
const ctrl = new SuperAdminController();

router.post('/login', validate(superAdminLoginSchema), ctrl.login);
router.get('/vendors', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getVendors);
router.get('/stats', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getStats);
router.post('/vendors/:id/approve', authJwt, requireRole(ROLES.SUPER_ADMIN), validate(approveVendorSchema), ctrl.approveVendor);
router.post('/vendors/:id/reject', authJwt, requireRole(ROLES.SUPER_ADMIN), validate(rejectVendorSchema), ctrl.rejectVendor);
router.get('/vendors/:id', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getVendorById);
router.patch('/vendors/:id/status', authJwt, requireRole(ROLES.SUPER_ADMIN), validate(updateVendorStatusSchema), ctrl.updateVendorStatus);
router.get('/profile', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getProfile);
router.patch('/profile', authJwt, requireRole(ROLES.SUPER_ADMIN), validate(superAdminUpdateProfileSchema), ctrl.updateProfile);

// Vendor Stripe billing
router.post('/vendors/:id/billing/setup', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.setupVendorBilling);
router.delete('/vendors/:id/billing/cancel', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.cancelVendorBilling);
router.get('/vendors/:id/billing/status', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getVendorBillingStatus);
router.post('/vendors/:id/billing/remind', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.sendBillingReminder);

// Subscriptions overview
router.get('/subscriptions', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getSubscriptions);

// Permanently delete a vendor and all associated data
router.delete('/vendors/:id', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.deleteVendor);

// Course Approvals
router.get('/courses/pending', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getPendingCourses);
router.get('/courses', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getAllCourses);
router.patch('/courses/:id/toggle-active', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.toggleCourseActive);

// Branch Approvals
router.get('/branches/pending', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getPendingBranches);
router.get('/branches', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.getAllBranches);
router.post('/branches/:id/approve', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.approveBranch);
router.post('/branches/:id/reject', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.rejectBranch);
router.patch('/branches/:id/status', authJwt, requireRole(ROLES.SUPER_ADMIN), ctrl.updateBranchStatus);

export default router;
