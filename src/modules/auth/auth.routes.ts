import { Router } from 'express';
import { AuthController } from './auth.controller';
import { authJwt } from '../../shared/middleware/authJwt';
import { rateLimit } from '../../shared/middleware/rateLimit';

const router = Router();
const ctrl = new AuthController();

// 5 attempts per 15 minutes for OTP/password endpoints
const otpLimiter = rateLimit(5, 15 * 60 * 1000);

router.post('/forgot-password', otpLimiter, ctrl.forgotPassword);
router.post('/verify-forgot-password', otpLimiter, ctrl.verifyForgotPasswordCode);
router.post('/verify-otp', otpLimiter, ctrl.verifyOtp);
router.post('/reset-password', otpLimiter, ctrl.resetPassword);
router.post('/login/request-otp', otpLimiter, ctrl.requestLoginOtp);
router.post('/login/verify-otp', otpLimiter, ctrl.verifyLoginOtp);
router.post('/forced-reset-password', authJwt, ctrl.forcedResetPassword);
router.post('/reset-password-token', authJwt, ctrl.resetPasswordWithToken);

export default router;
