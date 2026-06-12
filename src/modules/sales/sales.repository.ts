import prisma from '../../db/prisma';

export class SalesRepository {
    async findEnrolledStudents(tenantId: string, branchId?: string) {
        const where: any = { tenantId };
        if (branchId) {
            where.course = { branchId };
        }
        return prisma.enrollment.findMany({
            where,
            include: {
                student: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true,
                                phone: true,
                                role: true
                            }
                        },
                        payments: {
                            where: { tenantId },
                            orderBy: { createdAt: 'desc' }
                        }
                    }
                },
                course: {
                    select: {
                        id: true,
                        name: true,
                        fee: true
                    }
                }
            },
            orderBy: { enrolledAt: 'desc' }
        });
    }

    async findPayment(studentId: string, tenantId: string, amount: number) {
        return prisma.payment.findFirst({
            where: {
                studentId,
                tenantId,
                amount
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    async findEnrollmentById(id: string) {
        return prisma.enrollment.findUnique({
            where: { id },
            include: {
                student: {
                    include: {
                        user: true
                    }
                },
                course: true
            }
        });
    }
}
