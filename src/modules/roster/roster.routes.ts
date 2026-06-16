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

// Static paths MUST be before /:id to avoid param matching
router.get('/schedule', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getTodaySchedule);
router.get('/my-schedule', requireRole(ROLES.INSTRUCTOR), ctrl.getInstructorSchedule);

// CRUD routes
router.post('/', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), validate(createRosterSchema), ctrl.createRoster);
router.get('/', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getRosters);
router.get('/:id', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getRosterById);
router.get('/:id/students', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getRosterStudents);
router.patch('/:id', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), validate(updateRosterSchema), ctrl.updateRoster);
router.delete('/:id', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.deleteRoster);

export default router;
