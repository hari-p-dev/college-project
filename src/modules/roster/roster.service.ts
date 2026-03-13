import { RosterRepository } from './roster.repository';
import prisma from '../../db/prisma';

const repo = new RosterRepository();

export class RosterService {
    async createRoster(data: {
        tenantId: string;
        courseId: string;
        name: string;
        branchName?: string;
        days: string[];
        startTime: string;
        endTime: string;
        startDate?: string;
        endDate?: string;
        sections: { sectionName: string; instructorId?: string; instructorName?: string }[];
    }) {
        const course = await prisma.course.findUnique({ where: { id: data.courseId } });
        if (!course || course.tenantId !== data.tenantId) {
            throw Object.assign(new Error('Invalid course selected or course does not belong to vendor'), { status: 400 });
        }

        const payload = {
            ...data,
            startDate: data.startDate ? new Date(data.startDate) : undefined,
            endDate: data.endDate ? new Date(data.endDate) : undefined,
        };

        return await repo.createRoster(payload as any);
    }

    async getRosters(tenantId: string, startDate?: string, endDate?: string) {
        return await repo.findRostersByTenant(
            tenantId,
            startDate ? new Date(startDate) : undefined,
            endDate ? new Date(endDate) : undefined
        );
    }

    async getRosterById(id: string) {
        const roster = await repo.findRosterById(id);
        if (!roster) throw Object.assign(new Error('Roster not found'), { status: 404 });
        return roster;
    }

    async updateRoster(id: string, data: any) {
        await this.getRosterById(id);
        const payload = { ...data };
        if (data.startDate) payload.startDate = new Date(data.startDate);
        if (data.endDate) payload.endDate = new Date(data.endDate);
        return await repo.updateRoster(id, payload);
    }

    async deleteRoster(id: string) {
        await this.getRosterById(id);
        return await repo.deleteRoster(id);
    }

    async getStudentRoster(tenantId: string | undefined, userId: string, startDate?: string, endDate?: string) {
        return await repo.findRostersForStudent(
            tenantId,
            userId,
            startDate ? new Date(startDate) : undefined,
            endDate ? new Date(endDate) : undefined
        );
    }

    async getRosterEnrolledStudents(rosterId: string) {
        const roster = await this.getRosterById(rosterId);
        
        const enrollments = await prisma.enrollment.findMany({
            where: { courseId: roster.courseId },
            include: {
                student: {
                    include: {
                        user: {
                            select: {
                                firstName: true,
                                lastName: true,
                                email: true
                            }
                        }
                    }
                }
            }
        });

        return enrollments.map(en => ({
            id: en.studentId,
            name: `${en.student.user.firstName} ${en.student.user.lastName}`,
            email: en.student.user.email,
            status: en.status === 'ACTIVE' ? 'Enrolled' : en.status
        }));
    }
}
