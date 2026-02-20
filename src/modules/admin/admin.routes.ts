import { Router } from 'express';
import { AdminController } from './admin.controller';
import { authJwt } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { adminRegisterSchema, adminLoginSchema } from './admin.validation';

const router = Router();
const ctrl = new AdminController();

router.post('/register', validate(adminRegisterSchema), ctrl.register);
router.post('/login', validate(adminLoginSchema), ctrl.login);
router.get('/profile', authJwt, ctrl.getProfile);

export default router;
