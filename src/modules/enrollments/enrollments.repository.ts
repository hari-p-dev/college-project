import prisma from '../../db/prisma';

export class EnrollmentsRepository {
    async create(data: {
        tenantId: string;
        studentId: string;
        courseId: string;
        expirationDate: Date;
    }) {
        return prisma.enrollment.create({
            data: {
                ...data,
                status: 'ACTIVE',
                progress: 0,
            }
        });
    }

    async findByStudentAndCourse(studentId: string, courseId: string) {
        return prisma.enrollment.findFirst({
            where: {
                studentId,
                courseId,
            }
        });
    }

    async findManyByStudent(studentId: string) {
        return prisma.enrollment.findMany({
            where: { studentId, status: { in: ['ACTIVE', 'COMPLETED'] } },
            include: {
                course: {
                    select: {
                        id: true,
                        name: true,
                        thumbnail: true,
                        categoryGroup: true,
                        tenant: {
                            select: { name: true }
                        },
                        chapters: {
                            select: {
                                _count: { select: { lessons: true } }
                            }
                        }
                    }
                }
            }
        });
    }

    async updateProgress(studentId: string, courseId: string, progress: number) {
        const updateData: any = { progress: Math.min(100, Math.max(0, progress)) };
        if (progress >= 100) {
            updateData.status = 'COMPLETED';
            updateData.completedAt = new Date();
        }
        return prisma.enrollment.updateMany({
            where: { studentId, courseId },
            data: updateData,
        });
    }
}
