import prisma from '../../db/prisma';

export class PaymentsRepository {
    async create(data: {
        tenantId: string;
        studentId: string;
        amount: number;
        status: string;
        paymentMethod: string;
        paidAt?: Date | null;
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
}
