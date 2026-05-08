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


router.post('/', requireRole(ROLES.VENDOR, ROLES.BRANCH_ADMIN), validate(createDepartmentSchema), ctrl.create);
router.get('/', ctrl.getAll);
router.get('/:id', ctrl.getById);
router.patch('/:id', requireRole(ROLES.VENDOR, ROLES.BRANCH_ADMIN), validate(updateDepartmentSchema), ctrl.update);
router.delete('/:id', requireRole(ROLES.VENDOR, ROLES.BRANCH_ADMIN), ctrl.delete);

export default router;
