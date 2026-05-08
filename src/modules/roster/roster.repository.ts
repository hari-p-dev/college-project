import { Prisma } from '@prisma/client';
import prisma from '../../db/prisma';

export class RosterRepository {
    async createRoster(data: {
        tenantId: string;
        courseId: string;
        name: string;
        branchId?: string;
        startDate?: Date;
        endDate?: Date;
        schedules: { days: string[]; startTime: string; endTime: string }[];
        sections: { sectionName: string; instructorId?: string; instructorName?: string }[];
    }) {
        const { sections, schedules, ...rosterData } = data;
        return await prisma.roster.create({
            data: {
                ...rosterData,
                schedules: {
                    create: schedules,
                },
                sections: {
                    create: sections,
                },
            },
            include: {
                course: true,
                schedules: true,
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
        const where: Prisma.RosterWhereInput = { tenantId };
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

        return await prisma.roster.findMany({
            where,
            include: {
                course: true,
                schedules: true,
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
        return await prisma.roster.findUnique({
            where: { id },
            include: {
                course: true,
                schedules: true,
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
        const { sections, schedules, ...rosterData } = data;

        const updateData: Prisma.RosterUpdateInput = { ...rosterData };

        if (schedules) {
            if (schedules.length === 0) {
                throw Object.assign(new Error('Cannot update with empty schedules array'), { status: 400 });
            }
            updateData.schedules = {
                deleteMany: {},
                create: schedules,
            };
        }

        if (sections) {
            updateData.sections = {
                deleteMany: {},
                create: sections,
            };
        }

        return await prisma.roster.update({
            where: { id },
            data: updateData,
            include: {
                course: true,
                schedules: true,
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

    async deleteRoster(id: string) {
        return await prisma.roster.delete({ where: { id } });
    }

    async findRostersForStudent(tenantId: string | undefined, userId: string, startDate?: Date, endDate?: Date) {
        // 1. Get student's enrolled courses
        const student = await prisma.student.findUnique({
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
        const where: Prisma.RosterWhereInput = {
            tenantId: tenantId ? tenantId : { in: enrolledTenantIds },
            courseId: { in: courseIds },
            status: { in: ['ACTIVE', 'COMPLETED'] as any }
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

        return await prisma.roster.findMany({
            where,
            include: {
                course: true,
                schedules: true,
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
