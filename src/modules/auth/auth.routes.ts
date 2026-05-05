import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authJwt } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new AuthController();

// Shared auth routes
router.post('/forgot-password', ctrl.forgotPassword);
router.post('/verify-forgot-password', ctrl.verifyForgotPasswordCode);
router.post('/verify-otp', ctrl.verifyOtp);
router.post('/reset-password', ctrl.resetPassword);
router.post('/login/request-otp', ctrl.requestLoginOtp);
router.post('/login/verify-otp', ctrl.verifyLoginOtp);
router.post('/forced-reset-password', authJwt, ctrl.forcedResetPassword);
router.post('/reset-password-token', authJwt, ctrl.resetPasswordWithToken);

export default router;
