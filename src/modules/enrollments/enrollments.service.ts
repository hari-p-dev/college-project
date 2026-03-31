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

        if (course.fee === null || course.fee === undefined || course.fee < 0) {
            throw Object.assign(new Error('Invalid course fee. Please contact support.'), { status: 400 });
        }

        // 3. Check for existing enrollment
        const existing = await repo.findByStudentAndCourse(student.id, courseId);
        if (existing) {
            // Find existing payment status
            const payment = await prisma.payment.findFirst({
                where: { studentId: student.id, tenantId: course.tenantId, amount: course.fee },
                orderBy: { createdAt: 'desc' }
            });
            return { enrollment: existing, payment, message: 'Already enrolled' };
        }

        // 4. Create enrollment and payment in transaction
        return prisma.$transaction(async (tx) => {
            const expirationDate = new Date();
            expirationDate.setFullYear(expirationDate.getFullYear() + 1);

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
}
