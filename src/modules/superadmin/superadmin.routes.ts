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

export default router;
