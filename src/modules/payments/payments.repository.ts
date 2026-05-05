import prisma from '../../db/prisma';

export class PaymentsRepository {
    async create(data: {
        tenantId: string;
        studentId: string;
        courseId?: string | null;
        amount: number;
        status: string;
        paymentMethod: string;
        paidAt?: Date | null;
        stripePaymentIntentId?: string | null;
    }) {
        return prisma.payment.create({
            data: data as any
        });
    }

    async findManyByStudent(studentId: string) {
        return prisma.payment.findMany({
            where: { studentId },
            orderBy: { createdAt: 'desc' }
        });
    }

    async findById(id: string) {
        return prisma.payment.findUnique({
            where: { id }
        });
    }

    async updateStatus(id: string, status: string, paidAt: Date | null) {
        return prisma.payment.update({
            where: { id },
            data: { status: status as any, paidAt }
        });
    }

    async findPendingForCourse(studentId: string, tenantId: string, courseId: string, _amount: number) {
        return prisma.payment.findFirst({
            where: {
                studentId,
                tenantId,
                courseId,
                status: 'PENDING'
            },
            orderBy: { createdAt: 'desc' }
        });
    }
}
