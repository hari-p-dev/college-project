import { Prisma, RosterType } from '@prisma/client';
import prisma from '../../db/prisma';

const rosterInclude = {
    course: true,
    schedules: true,
    sections: {
        include: {
            instructor: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
    },
};

export class RosterRepository {
    async createRoster(data: {
        tenantId: string;
        courseId: string;
        name: string;
        branchId?: string;
        type?: string;
        createdBy?: string;
        startDate?: Date;
        endDate?: Date;
        schedules: { days: string[]; startTime: string; endTime: string }[];
        sections: { sectionName: string; instructorId?: string; instructorName?: string }[];
    }) {
        const { sections, schedules, type, ...rosterData } = data;
        return prisma.roster.create({
            data: {
                ...rosterData,
                type: (type as RosterType) || RosterType.WEEKLY,
                schedules: { create: schedules },
                sections: { create: sections },
            },
            include: rosterInclude,
        });
    }

    async findRosters(tenantId: string, branchId?: string, startDate?: Date, endDate?: Date) {
        const where: Prisma.RosterWhereInput = { tenantId };
        if (branchId) where.branchId = branchId;
        if (startDate && endDate) {
            where.OR = [
                { startDate: { lte: endDate }, endDate: { gte: startDate } },
                { startDate: null, endDate: null },
            ];
        }
        return prisma.roster.findMany({ where, include: rosterInclude, orderBy: { createdAt: 'desc' } });
    }

    async findRosterById(id: string) {
        return prisma.roster.findUnique({ where: { id }, include: rosterInclude });
    }

    async updateRoster(id: string, data: any) {
        const { sections, schedules, ...rosterData } = data;
        const updateData: Prisma.RosterUpdateInput = { ...rosterData };

        if (schedules) {
            updateData.schedules = { deleteMany: {}, create: schedules };
        }
        if (sections) {
            updateData.sections = { deleteMany: {}, create: sections };
        }

        return prisma.roster.update({ where: { id }, data: updateData, include: rosterInclude });
    }

    async deleteRoster(id: string) {
        return prisma.roster.delete({ where: { id } });
    }

    async findRostersByInstructor(userId: string, branchId?: string) {
        const where: Prisma.RosterWhereInput = {
            status: 'ACTIVE',
            sections: { some: { instructorId: userId } },
        };
        if (branchId) where.branchId = branchId;
        return prisma.roster.findMany({ where, include: rosterInclude, orderBy: { createdAt: 'desc' } });
    }

    async findRostersForStudent(tenantId: string | undefined, userId: string, startDate?: Date, endDate?: Date) {
        // Check if this student is a child linked to a parent
        const parentLink = await prisma.parentStudent.findFirst({
            where: { studentUserId: userId, verified: true },
        });

        const student = await prisma.student.findUnique({
            where: { userId },
            include: {
                enrollments: {
                    where: { status: { in: ['ACTIVE', 'COMPLETED'] as any } },
                    select: { courseId: true, tenantId: true },
                },
            },
        });

        if (!student || student.enrollments.length === 0) return [];

        const courseIds = student.enrollments.map(e => e.courseId);

        const where: Prisma.RosterWhereInput = {
            courseId: { in: courseIds },
            status: 'ACTIVE',
        };

        if (startDate && endDate) {
            where.OR = [
                { startDate: { lte: endDate }, endDate: { gte: startDate } },
                { startDate: null, endDate: null },
            ];
        }

        return prisma.roster.findMany({ where, include: rosterInclude });
    }
}
