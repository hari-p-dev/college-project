import { AuthRepository } from './auth.repository';
import { hashPassword } from '../../shared/utils/crypto';
import { sendLoginOtpEmail, sendNewPasswordEmail } from '../../shared/utils/mailer';
// eslint-disable-next-line @typescript-eslint/no-unused-vars
import { ERROR_MESSAGES } from '../../shared/constants';

const repo = new AuthRepository();

export class AuthService {
    async forgotPassword(email: string) {
        const user = await repo.findUserByEmail(email);
        if (!user) {
            // We return success even if user not found for security reasons
            return { message: 'If an account exists with this email, you will receive a new password shortly.' };
        }

        // Branch Admin check
        if (user.role === 'BRANCH_ADMIN') {
            if (!user.branch || user.branch.status !== 'ACTIVE') {
                throw Object.assign(new Error('Access restricted: Branch is not active'), { status: 403 });
            }
        }

        // Vendor check
        if (user.role === 'VENDOR') {
            if (!user.tenant || user.tenant.status !== 'ACTIVE') {
                throw Object.assign(new Error('Access restricted: School is not active'), { status: 403 });
            }
        }

        // Generate a random 8-character alphanumeric password
        const newPassword = Math.random().toString(36).slice(-8);
        const hashedPassword = await hashPassword(newPassword);

        await repo.updateUser(user.id, { 
            password: hashedPassword,
            verificationOtp: null // Clear any pending OTPs
        });

        // Send email with the plain-text new password
        sendNewPasswordEmail(email, `${user.firstName} ${user.lastName}`, newPassword)
            .catch(err => console.error('Failed to send new password email:', err));

        return { message: 'If an account exists with this email, you will receive a new password shortly.' };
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

    async requestLoginOtp(email: string, requiredRole?: string, password?: string) {
        const user = await repo.findUserByEmail(email);
        if (!user) {
            throw Object.assign(new Error('Account not found'), { status: 404 });
        }

        // Strict role check if specified
        if (requiredRole && user.role !== requiredRole) {
            throw Object.assign(new Error('Unauthorized access to this login portal'), { status: 403 });
        }

        // Verify password if provided
        if (password) {
            const { comparePassword } = await import('../../shared/utils/crypto');
            const isValid = await comparePassword(password, user.password);
            if (!isValid) {
                throw Object.assign(new Error('Invalid email or password'), { status: 401 });
            }
        }

        // Branch Admin check
        if (user.role === 'BRANCH_ADMIN') {
            if (!user.branch) {
                throw Object.assign(new Error('Branch association missing'), { status: 403 });
            }
            if (user.branch.status !== 'ACTIVE') {
                const statusMsg = user.branch.status === 'PENDING' 
                    ? 'Your branch registration is under review.' 
                    : `Your branch is currently ${user.branch.status.toLowerCase()}.`;
                throw Object.assign(new Error(statusMsg), { status: 403 });
            }
        }

        // Vendor check
        if (user.role === 'VENDOR') {
            if (!user.tenant || user.tenant.status !== 'ACTIVE') {
                throw Object.assign(new Error('Your school account is not active'), { status: 403 });
            }
        }

        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        await repo.updateUser(user.id, { verificationOtp: otp });

        // Send email
        sendLoginOtpEmail(email, otp, `${user.firstName} ${user.lastName}`)
            .catch(err => console.error('Failed to send login OTP email:', err));

        return { message: 'Verification code sent to your email.' };
    }

    async verifyLoginOtp(email: string, otp: string) {
        const user = await repo.findUserByEmail(email);
        if (!user || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid or expired OTP'), { status: 400 });
        }

        // Clear OTP after successful verification
        await repo.updateUser(user.id, { verificationOtp: null });
        
        return { message: 'Verification successful', verified: true };
    }
}
