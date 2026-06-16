import { Router } from 'express';
import { BranchesController } from './branches.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new BranchesController();

router.post('/', authJwt, requireRole('VENDOR', 'SUPER_ADMIN'), ctrl.create);
router.get('/', authJwt, requireRole('VENDOR', 'SUPER_ADMIN'), ctrl.getAll);
router.get('/:id', authJwt, requireRole('VENDOR', 'SUPER_ADMIN'), ctrl.getById);
router.patch('/:id', authJwt, requireRole('VENDOR', 'SUPER_ADMIN'), ctrl.update);
router.delete('/:id', authJwt, requireRole('VENDOR', 'SUPER_ADMIN'), ctrl.delete);

export default router;
