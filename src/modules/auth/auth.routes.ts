import { Router } from 'express';
import { AuthController } from './auth.controller';

const router = Router();
const ctrl = new AuthController();

// Shared auth routes
router.post('/forgot-password', ctrl.forgotPassword);
router.post('/verify-otp', ctrl.verifyOtp);
router.post('/reset-password', ctrl.resetPassword);
router.post('/login/request-otp', ctrl.requestLoginOtp);
router.post('/login/verify-otp', ctrl.verifyLoginOtp);

export default router;
