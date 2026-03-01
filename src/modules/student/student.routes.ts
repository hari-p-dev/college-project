import { Router } from 'express';
import { StudentController } from './student.controller';
import { authJwt } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { studentRegisterSchema, studentLoginSchema } from './student.validation';

const router = Router();
const ctrl = new StudentController();

router.post('/register', validate(studentRegisterSchema), ctrl.register);
router.post('/login', validate(studentLoginSchema), ctrl.login);
router.get('/profile', authJwt, ctrl.getProfile);
router.get('/dashboard', authJwt, ctrl.getDashboard);

export default router;
