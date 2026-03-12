import { Router } from 'express';
import { RosterController } from './roster.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { createRosterSchema, updateRosterSchema } from './roster.validation';
import { ROLES } from '../../shared/constants';

const router = Router();
const ctrl = new RosterController();

// All roster routes require authentication
router.use(authJwt);

// Vendor/Instructor routes
router.post('/', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), validate(createRosterSchema), ctrl.createRoster);
router.get('/', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getRosters);
router.get('/:id', ctrl.getRosterById);
router.get('/:id/students', ctrl.getRosterStudents);
router.patch('/:id', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), validate(updateRosterSchema), ctrl.updateRoster);
router.delete('/:id', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.deleteRoster);

export default router;
