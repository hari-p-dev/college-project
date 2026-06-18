import { Router } from 'express';
import { DepartmentsController } from './departments.controller';
import { authJwt, requireRole, requireActiveSubscription, requireActiveBranch } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { createDepartmentSchema, updateDepartmentSchema } from './departments.validation';
import { ROLES } from '../../shared/constants';

const router = Router();
const ctrl = new DepartmentsController();

// All department routes require auth and active subscription
router.use(authJwt);
router.use(requireActiveSubscription);
router.use(requireActiveBranch);


router.post('/', requireRole(ROLES.VENDOR), validate(createDepartmentSchema), ctrl.create);
router.get('/', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getAll);
router.get('/:id', requireRole(ROLES.VENDOR, ROLES.INSTRUCTOR), ctrl.getById);
router.patch('/:id', requireRole(ROLES.VENDOR), validate(updateDepartmentSchema), ctrl.update);
router.delete('/:id', requireRole(ROLES.VENDOR), ctrl.delete);

export default router;
