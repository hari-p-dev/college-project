import { EnrollmentsRepository } from './enrollments.repository';
import { ERROR_MESSAGES } from '../../shared/constants';
import prisma from '../../db/prisma';

const repo = new EnrollmentsRepository();

export class EnrollmentsService {
    async enroll(userId: string, courseId: string, isPayLater: boolean = false) {
        // 1. Get student profile
        const student = await prisma.student.findUnique({
            where: { userId },
            include: { user: true }
        });

        if (!student) {
            throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 404 });
        }

        // 2. Check if course exists
        const course = await prisma.course.findUnique({
            where: { id: courseId }
        });

        if (!course) {
            throw Object.assign(new Error('Course not found'), { status: 404 });
        }

        // Block enrollment on deactivated courses
        if (!course.isActive) {
            throw Object.assign(new Error('This course is currently not available for enrollment.'), { status: 403 });
        }

        // 2.5 Age Gate Enforcement (skip for parents)
        if (student.user.role !== 'PARENT' && (course.minAge || course.maxAge) && student.dateOfBirth) {
            const birthDate = new Date(student.dateOfBirth);
            const today = new Date();
            let age = today.getFullYear() - birthDate.getFullYear();
            const m = today.getMonth() - birthDate.getMonth();
            if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
                age--;
            }

            if (course.minAge && age < course.minAge) {
                throw Object.assign(
                    new Error(`You must be at least ${course.minAge} years old to enroll in this course.`),
                    { status: 403 }
                );
            }

            if (course.maxAge && age > course.maxAge) {
                throw Object.assign(
                    new Error(`This course is only available for students aged ${course.maxAge} or younger.`),
                    { status: 403 }
                );
            }
        }

        if (course.fee === null || course.fee === undefined || course.fee < 0) {
            throw Object.assign(new Error('Invalid course fee. Please contact support.'), { status: 400 });
        }

        // 3. Check for existing enrollment (only block if ACTIVE or PENDING)
        const existing = await repo.findByStudentAndCourse(student.id, courseId);
        if (existing && existing.status !== 'COMPLETED') {
            // Find existing payment status
            const payment = await prisma.payment.findFirst({
                where: { studentId: student.id, tenantId: course.tenantId, amount: course.fee },
                orderBy: { createdAt: 'desc' }
            });
            return { enrollment: existing, payment, message: 'Already enrolled' };
        }

        // 3.5 Capacity Check & Waitlist
        if (course.maxStudents) {
            const activeCount = await prisma.enrollment.count({
                where: { courseId, status: { in: ['ACTIVE', 'PENDING'] as any } }
            });

            if (activeCount >= course.maxStudents) {
                // Automatically add to waitlist if full
                const enrollment = await prisma.enrollment.create({
                    data: {
                        tenantId: course.tenantId,
                        studentId: student.id,
                        courseId: course.id,
                        status: 'WAITLISTED' as any,
                        progress: 0,
                        expirationDate: new Date(), // Placeholder until enrolled
                    }
                });
                return { 
                    enrollment, 
                    message: 'This course is currently full. You have been added to the waitlist.',
                    isWaitlisted: true 
                };
            }
        }

        // 4. Create enrollment and payment in transaction
        return prisma.$transaction(async (tx) => {
            const days = course.durationDays || 90; // Default to 90 days if not set
            console.log(`[ENROLLMENT] Creating enrollment for course ${course.id}. Duration days: ${course.durationDays}, using: ${days}`);
            const expirationDate = new Date(Date.now() + days * 86400000);

            const enrollment = await tx.enrollment.create({
                data: {
                    tenantId: course.tenantId,
                    studentId: student.id,
                    courseId: course.id,
                    status: 'ACTIVE',
                    progress: 0,
                    expirationDate,
                }
            });

            const payment = await tx.payment.create({
                data: {
                    tenantId: course.tenantId,
                    studentId: student.id,
                    amount: course.fee,
                    status: isPayLater ? 'PENDING' : 'COMPLETED',
                    paymentMethod: isPayLater ? 'pay_later' : 'credit_card',
                    paidAt: isPayLater ? null : new Date(),
                }
            });

            return { enrollment, payment };
        });
    }

    async getMyEnrollments(studentId: string) {
        return repo.findManyByStudent(studentId);
    }

    async updateProgress(studentId: string, courseId: string, progress: number) {
        return repo.updateProgress(studentId, courseId, progress);
    }

    async cancelEnrollment(userId: string, courseId: string) {
        const student = await prisma.student.findUnique({ where: { userId } });
        if (!student) throw Object.assign(new Error('Student not found'), { status: 404 });

        const enrollment = await prisma.enrollment.findFirst({
            where: { studentId: student.id, courseId }
        });
        if (!enrollment) throw Object.assign(new Error('Enrollment not found'), { status: 404 });

        // Only allow cancellation if payment is PENDING (not paid)
        const payment = await prisma.payment.findFirst({
            where: { studentId: student.id, tenantId: enrollment.tenantId, status: 'COMPLETED', OR: [{ courseId }, { amount: { gte: 0 }, courseId: null }] }
        });
        if (payment) throw Object.assign(new Error('Cannot cancel a paid enrollment'), { status: 400 });

        // Delete enrollment and pending payment in transaction
        await prisma.$transaction([
            prisma.payment.deleteMany({ where: { studentId: student.id, tenantId: enrollment.tenantId, status: 'PENDING', courseId: null } }),
            prisma.enrollment.delete({ where: { id: enrollment.id } })
        ]);

        return { message: 'Enrollment cancelled successfully' };
    }
}
