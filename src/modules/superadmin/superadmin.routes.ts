import { Router } from 'express';
import { SuperAdminController } from './superadmin.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new SuperAdminController();

router.post('/login', ctrl.login);
router.get('/schools', authJwt, requireRole('SUPER_ADMIN'), ctrl.getSchools);
router.get('/stats', authJwt, requireRole('SUPER_ADMIN'), ctrl.getStats);
router.post('/schools/:id/approve', authJwt, requireRole('SUPER_ADMIN'), ctrl.approveSchool);
router.post('/schools/:id/reject', authJwt, requireRole('SUPER_ADMIN'), ctrl.rejectSchool);

export default router;
