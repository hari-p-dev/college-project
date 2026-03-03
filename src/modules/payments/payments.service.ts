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
}
