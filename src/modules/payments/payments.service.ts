import { PaymentsRepository } from './payments.repository';
import prisma from '../../db/prisma';

const repo = new PaymentsRepository();

export class PaymentsService {
    async getStudentPayments(userId: string) {
        const student = await prisma.student.findUnique({
            where: { userId }
        });
        if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });
        return repo.findManyByStudent(student.id);
    }

    async getPaymentDetails(paymentId: string) {
        return repo.findById(paymentId);
    }

    async completeCoursePayment(userId: string, courseId: string) {
        const student = await prisma.student.findUnique({
            where: { userId }
        });
        if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

        const course = await prisma.course.findUnique({
            where: { id: courseId }
        });
        if (!course) throw Object.assign(new Error('Course not found'), { status: 404 });

        const payment = await repo.findPendingForCourse(student.id, course.tenantId, course.fee);
        if (!payment) throw Object.assign(new Error('No pending payment found for this course'), { status: 404 });

        const result = await repo.updateStatus(payment.id, 'COMPLETED', new Date());

        // Upgrade user to full STUDENT status - resolving "Insufficient permissions" for paid students
        await prisma.user.update({
            where: { id: userId },
            data: { role: 'STUDENT' }
        });

        return result;
    }
}
