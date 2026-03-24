import { AuthRepository } from './auth.repository';
import { hashPassword } from '../../shared/utils/crypto';
import { sendForgotPasswordOtp } from '../../shared/utils/mailer';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { ERROR_MESSAGES } from '../../shared/constants';

const repo = new AuthRepository();

export class AuthService {
    async forgotPassword(email: string) {
        const user = await repo.findUserByEmail(email);
        if (!user) {
            // We return success even if user not found for security reasons
            return { message: 'If an account exists with this email, you will receive an OTP shortly.' };
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await repo.updateUser(user.id, { verificationOtp: otp });

        // Send email
        sendForgotPasswordOtp(email, otp, `${user.firstName} ${user.lastName}`)
            .catch(err => console.error('Failed to send forgot password email:', err));

        return { message: 'If an account exists with this email, you will receive an OTP shortly.' };
    }

    async verifyOtp(email: string, otp: string) {
        const user = await repo.findUserByEmail(email);
        if (!user || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid or expired OTP'), { status: 400 });
        }
        return { message: 'OTP verified' };
    }

    async resetPassword(email: string, otp: string, newPassword: any) {
        const user = await repo.findUserByEmail(email);
        if (!user || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid or expired OTP'), { status: 400 });
        }

        const hashedPassword = await hashPassword(newPassword);
        await repo.updateUser(user.id, {
            password: hashedPassword,
            verificationOtp: null // Clear OTP after use
        });

        return { message: 'Password reset successfully. You can now login with your new password.' };
    }
}
