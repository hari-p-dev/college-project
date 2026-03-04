import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new AuthService();

export class AuthController {
    forgotPassword = asyncHandler(async (req: Request, res: Response) => {
        const { email } = req.body;
        const result = await service.forgotPassword(email);
        res.status(200).json({ success: true, ...result });
    });

    verifyOtp = asyncHandler(async (req: Request, res: Response) => {
        const { email, otp } = req.body;
        const result = await service.verifyOtp(email, otp);
        res.status(200).json({ success: true, ...result });
    });

    resetPassword = asyncHandler(async (req: Request, res: Response) => {
        const { email, otp, newPassword } = req.body;
        const result = await service.resetPassword(email, otp, newPassword);
        res.status(200).json({ success: true, ...result });
    });
}
