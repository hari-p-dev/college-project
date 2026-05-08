import { Router } from 'express';
import { BranchesController } from './branches.controller';
import { authJwt } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new BranchesController();

router.post('/', authJwt, ctrl.create);
router.get('/', authJwt, ctrl.getAll);
router.get('/:id', authJwt, ctrl.getById);
router.patch('/:id', authJwt, ctrl.update);
router.delete('/:id', authJwt, ctrl.delete);

export default router;
