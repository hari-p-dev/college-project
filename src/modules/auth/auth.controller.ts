import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new AuthService();

export class AuthController {
    forgotPassword = asyncHandler(async (req: Request, res: Response) => {
        const { email, requiredRole } = req.body;
        const { message } = await service.forgotPassword(email, requiredRole);
        res.status(200).json(success(null, message));
    });

    verifyForgotPasswordCode = asyncHandler(async (req: Request, res: Response) => {
        const { email, code } = req.body;
        const { message, ...data } = await service.verifyForgotPasswordCode(email, code);
        res.status(200).json(success(data, message));
    });

    verifyOtp = asyncHandler(async (req: Request, res: Response) => {
        const { email, otp } = req.body;
        const result = await service.verifyOtp(email, otp);
        res.status(200).json(success(result));
    });

    resetPassword = asyncHandler(async (req: Request, res: Response) => {
        const { email, otp, newPassword } = req.body;
        const result = await service.resetPassword(email, otp, newPassword);
        res.status(200).json(success(result));
    });

    requestLoginOtp = asyncHandler(async (req: Request, res: Response) => {
        const { email, requiredRole, password } = req.body;
        const result = await service.requestLoginOtp(email, requiredRole, password);
        res.status(200).json(success(result));
    });

    verifyLoginOtp = asyncHandler(async (req: Request, res: Response) => {
        const { email, otp } = req.body;
        const result = await service.verifyLoginOtp(email, otp);
        res.status(200).json(success(result));
    });

    forcedResetPassword = asyncHandler(async (req: Request, res: Response) => {
        const { currentPassword, newPassword } = req.body;
        const userId = req.user?.userId;
        if (!userId) throw Object.assign(new Error('User context missing'), { status: 401 });
        
        const result = await service.forcedResetPassword(userId, currentPassword, newPassword);
        res.status(200).json(success(result));
    });

    resetPasswordWithToken = asyncHandler(async (req: Request, res: Response) => {
        const { newPassword } = req.body;
        const userId = req.user?.userId;
        if (!userId) throw Object.assign(new Error('User context missing'), { status: 401 });
        
        const result = await service.resetPasswordWithToken(userId, newPassword);
        res.status(200).json(success(result));
    });
}
