import { Router } from 'express';
import { VendorController } from './vendor.controller';
import { authJwt } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { vendorRegisterSchema, vendorLoginSchema, vendorUpdateProfileSchema } from './vendor.validation';

const router = Router();
const ctrl = new VendorController();

router.post('/register', validate(vendorRegisterSchema), ctrl.register);
router.post('/login', validate(vendorLoginSchema), ctrl.login);
router.get('/profile', authJwt, ctrl.getProfile);
router.patch('/profile', authJwt, validate(vendorUpdateProfileSchema), ctrl.updateProfile);
router.get('/dashboard', authJwt, ctrl.getDashboard);
router.get('/instructors', authJwt, ctrl.getInstructors);

export default router;
