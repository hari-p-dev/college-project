import { Router } from 'express';
import { VendorController } from './vendor.controller';
import { authJwt, requireRole, requireActiveSubscription } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { vendorRegisterSchema, vendorLoginSchema, vendorUpdateProfileSchema } from './vendor.validation';

const router = Router();
const ctrl = new VendorController();

// Public routes — no subscription check
router.post('/register', validate(vendorRegisterSchema), ctrl.register);
router.post('/login', validate(vendorLoginSchema), ctrl.login);

// Billing routes — auth + role required but NO subscription gate (vendors need this even when blocked)
router.get('/billing/portal', authJwt, requireRole('VENDOR'), ctrl.getBillingPortal);
router.get('/billing/checkout', authJwt, requireRole('VENDOR'), ctrl.getCheckoutUrl);
router.get('/billing/verify', authJwt, requireRole('VENDOR'), ctrl.verifySession);
router.post('/billing/cancel', authJwt, requireRole('VENDOR'), ctrl.cancelPayment);

// Protected routes — requires auth AND active subscription
router.get('/profile', authJwt, requireActiveSubscription, ctrl.getProfile);
router.patch('/profile', authJwt, requireActiveSubscription, validate(vendorUpdateProfileSchema), ctrl.updateProfile);
router.get('/dashboard', authJwt, requireActiveSubscription, ctrl.getDashboard);
router.get('/instructors', authJwt, requireActiveSubscription, ctrl.getInstructors);

export default router;
