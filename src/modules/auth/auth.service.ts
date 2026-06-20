import { generateOtp, hashPassword } from '../../shared/utils/crypto';
import prisma from '../../db/prisma';
import logger from '../../shared/utils/logger';
import { AuthRepository } from './auth.repository';
import { sendLoginOtpEmail, sendForgotPasswordOtp, sendPasswordResetSuccessEmail } from '../../shared/utils/mailer';


const repo = new AuthRepository();

export class AuthService {
    async forgotPassword(email: string, requiredRole?: string) {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await repo.findUserByEmail(normalizedEmail);

        const roleLabels: Record<string, string> = {
            STUDENT: 'Student',
            PARENT: 'Parent',
            INSTRUCTOR: 'Instructor',
            VENDOR: 'Vendor',
            BRANCH_ADMIN: 'Branch Admin',
            SUPER_ADMIN: 'Super Admin',
        };

        if (!user) {
            if (requiredRole && roleLabels[requiredRole]) {
                throw Object.assign(new Error(`It is not a registered ${roleLabels[requiredRole]} email address`), { status: 404 });
            }
            return { message: 'If an account exists with this email, you will receive an OTP shortly.' };
        }

        // Role check for portal-specific forgot password
        if (requiredRole && roleLabels[requiredRole] && user.role !== requiredRole) {
            throw Object.assign(new Error(`It is not a registered ${roleLabels[requiredRole]} email address`), { status: 404 });
        }

        // Branch Admin check
        if (user.role === 'BRANCH_ADMIN') {
            if (!user.branch || user.branch.status !== 'ACTIVE') {
                throw Object.assign(new Error('Super Admin deactivated your branch'), { status: 403 });
            }
        }

        // Vendor check
        if (user.role === 'VENDOR') {
            if (!user.tenant || user.tenant.status !== 'ACTIVE') {
                const msg = user.tenant?.status === 'PENDING'
                    ? 'Your registration is under review. You will be able to log in once it is approved.'
                    : 'Your vendor account is not active. Please contact the Super Admin.';
                throw Object.assign(new Error(msg), { status: 403 });
            }
        }

        // Generate 6-digit OTP
        const otp = generateOtp();

        const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

        await repo.updateUser(user.id, { 
            verificationOtp: otp,
            otpExpiresAt
        });

        // Send email with OTP
        sendForgotPasswordOtp(email, otp, `${user.firstName} ${user.lastName}`)
            .catch(err => logger.error('Failed to send forgot password OTP email:', err));

        return { message: 'If an account exists with this email, you will receive an OTP shortly.' };
    }

    async verifyForgotPasswordCode(email: string, otp: string) {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await repo.findUserByEmail(normalizedEmail);
        if (!user) {
            throw Object.assign(new Error('Account not found'), { status: 404 });
        }

        if (!user.verificationOtp || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid OTP'), { status: 401 });
        }

        if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
            throw Object.assign(new Error('OTP has expired'), { status: 401 });
        }

        // Clear OTP and expiration after verification
        await repo.updateUser(user.id, { verificationOtp: null, otpExpiresAt: null });

        const { signToken } = await import('../../shared/utils/crypto');
        
        // Return a short-lived token for password reset
        const token = signToken({ 
            userId: user.id, 
            email: user.email, 
            role: user.role 
        }, '15m');

        return { 
            message: 'Verification successful', 
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                name: `${user.firstName} ${user.lastName}`
            }
        };
    }

    async resetPasswordWithToken(userId: string, newPassword: any) {
        const user = await repo.findUserById(userId);
        if (!user) {
            throw Object.assign(new Error('User not found'), { status: 404 });
        }

        const hashedPassword = await hashPassword(newPassword);
        await repo.updateUser(user.id, {
            password: hashedPassword,
            requiresPasswordReset: false
        } as any);

        // Send confirmation email
        sendPasswordResetSuccessEmail(user.email, `${user.firstName} ${user.lastName}`, (user as any).role)
            .catch(err => logger.error('Failed to send password reset success email:', err));

        return { message: 'Password reset successfully. You can now login with your new password.' };
    }

    async verifyOtp(email: string, otp: string) {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await repo.findUserByEmail(normalizedEmail);
        if (!user || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid OTP'), { status: 400 });
        }
        if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
            throw Object.assign(new Error('OTP has expired'), { status: 400 });
        }
        return { message: 'OTP verified' };
    }

    async resetPassword(email: string, otp: string, newPassword: any) {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await repo.findUserByEmail(normalizedEmail);
        if (!user || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid OTP'), { status: 400 });
        }
        if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
            throw Object.assign(new Error('OTP has expired'), { status: 400 });
        }

        const hashedPassword = await hashPassword(newPassword);
        await repo.updateUser(user.id, {
            password: hashedPassword,
            verificationOtp: null, // Clear OTP after use
            otpExpiresAt: null
        });

        return { message: 'Password reset successfully. You can now login with your new password.' };
    }

    async requestLoginOtp(email: string, requiredRole?: string, password?: string) {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await repo.findUserByEmail(normalizedEmail);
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
                throw Object.assign(new Error('Super Admin deactivated your branch'), { status: 403 });
            }
        }

        // Vendor check
        if (user.role === 'VENDOR') {
            if (!user.tenant || user.tenant.status !== 'ACTIVE') {
                const msg = user.tenant?.status === 'PENDING'
                    ? 'Your registration is under review. You will be able to log in once it is approved.'
                    : 'Your vendor account is not active. Please contact the Super Admin.';
                throw Object.assign(new Error(msg), { status: 403 });
            }
        }

        // Instructor check
        if (user.role === 'INSTRUCTOR') {
            if (!user.tenant || user.tenant.status !== 'ACTIVE') {
                throw Object.assign(new Error('Your vendor subscription is Deactivated. Please contact the Super Admin.'), { status: 403 });
            }
            if (user.branch && user.branch.status !== 'ACTIVE') {
                throw Object.assign(new Error('Your branch is deactivated by Super Admin'), { status: 403 });
            }
        }

        const otp = generateOtp();
        const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
        await repo.updateUser(user.id, { verificationOtp: otp, otpExpiresAt });

        // Send email
        sendLoginOtpEmail(email, otp, `${user.firstName} ${user.lastName}`)
            .catch(err => logger.error('Failed to send login OTP email:', err));

        return { message: 'Verification code sent to your email.' };
    }

    async verifyLoginOtp(email: string, otp: string) {
        const normalizedEmail = email.toLowerCase().trim();
        const user = await repo.findUserByEmail(normalizedEmail);
        if (!user || user.verificationOtp !== otp) {
            throw Object.assign(new Error('Invalid OTP'), { status: 400 });
        }
        if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
            throw Object.assign(new Error('OTP has expired'), { status: 400 });
        }

        // Clear OTP after successful verification
        await repo.updateUser(user.id, { verificationOtp: null, otpExpiresAt: null });
        
        return { message: 'Verification successful', verified: true };
    }

    async forcedResetPassword(userId: string, currentPassword: any, newPassword: any) {
        const user = await prisma.user.findUnique({ where: { id: userId } });
        if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

        const { comparePassword } = await import('../../shared/utils/crypto');
        const isValid = await comparePassword(currentPassword, user.password);
        if (!isValid) {
            throw Object.assign(new Error('Current password is incorrect'), { status: 401 });
        }

        const hashedPassword = await hashPassword(newPassword);
        await repo.updateUser(userId, {
            password: hashedPassword,
            requiresPasswordReset: false
        });

        // Notify user via email
        const { sendPasswordResetSuccessEmail } = await import('../../shared/utils/mailer');
        sendPasswordResetSuccessEmail(user.email, `${user.firstName} ${user.lastName}`, (user as any).role)
            .catch(err => logger.error('Failed to send password reset success email:', err));

        return { message: 'Password updated successfully' };
    }
}
