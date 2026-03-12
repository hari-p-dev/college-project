import prisma from '../../db/prisma';

export class RosterRepository {
    async createRoster(data: {
        tenantId: string;
        courseId: string;
        name: string;
        branchName?: string;
        days: string[];
        startTime: string;
        endTime: string;
        startDate?: Date;
        endDate?: Date;
        sections: { sectionName: string; instructorId?: string; instructorName?: string }[];
    }) {
        const { sections, ...rosterData } = data;
        return await (prisma as any).roster.create({
            data: {
                ...rosterData,
                sections: {
                    create: sections,
                },
            },
            include: {
                course: true,
                sections: {
                    include: {
                        instructor: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                                email: true,
                            },
                        },
                    },
                },
            },
        });
    }

    async findRostersByTenant(tenantId: string, startDate?: Date, endDate?: Date) {
        if (!tenantId) return [];
        const where: any = { tenantId };
        if (startDate && endDate) {
            where.OR = [
                {
                    startDate: { lte: endDate },
                    endDate: { gte: startDate }
                },
                {
                    startDate: null,
                    endDate: null
                }
            ];
        }

        return await (prisma as any).roster.findMany({
            where,
            include: {
                course: true,
                sections: {
                    include: {
                        instructor: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
    }

    async findRosterById(id: string) {
        return await (prisma as any).roster.findUnique({
            where: { id },
            include: {
                course: true,
                sections: {
                    include: {
                        instructor: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                            },
                        },
                    },
                },
            },
        });
    }

    async updateRoster(id: string, data: any) {
        const { sections, ...rosterData } = data;

        if (sections) {
            await (prisma as any).rosterSection.deleteMany({ where: { rosterId: id } });
            return await (prisma as any).roster.update({
                where: { id },
                data: {
                    ...rosterData,
                    sections: {
                        create: sections,
                    },
                },
                include: { sections: true },
            });
        }

        return await (prisma as any).roster.update({
            where: { id },
            data: rosterData,
            include: { sections: true },
        });
    }

    async deleteRoster(id: string) {
        return await (prisma as any).roster.delete({ where: { id } });
    }

    async findRostersForStudent(tenantId: string | undefined, userId: string, startDate?: Date, endDate?: Date) {
        // 1. Get student's enrolled courses
        const student = await (prisma as any).student.findUnique({
            where: { userId },
            include: {
                enrollments: {
                    where: {
                        ...(tenantId ? { tenantId } : {}),
                        status: 'ACTIVE'
                    },
                    select: { courseId: true, tenantId: true }
                }
            }
        });

        if (!student || student.enrollments.length === 0) {
            return [];
        }

        const courseIds = student.enrollments.map((e: any) => e.courseId);
        const enrolledTenantIds = [...new Set(student.enrollments.map((e: any) => e.tenantId))];

        // 2. Build query
        const where: any = {
            tenantId: tenantId ? tenantId : { in: enrolledTenantIds },
            courseId: { in: courseIds },
            status: { in: ['ACTIVE', 'COMPLETED'] }
        };

        if (startDate && endDate) {
            where.OR = [
                {
                    startDate: { lte: endDate },
                    endDate: { gte: startDate }
                },
                {
                    startDate: null,
                    endDate: null
                }
            ];
        }

        return await (prisma as any).roster.findMany({
            where,
            include: {
                course: true,
                sections: {
                    include: {
                        instructor: {
                            select: {
                                id: true,
                                firstName: true,
                                lastName: true,
                            },
                        },
                    },
                },
            },
        });
    }
}
