import { RosterRepository } from './roster.repository';
import prisma from '../../db/prisma';

const repo = new RosterRepository();

interface UserContext {
    tenantId: string;
    userId: string;
    branchId?: string;
    role: string;
}

export class RosterService {
    async createRoster(data: {
        courseId: string;
        name: string;
        branchId?: string;
        type?: string;
        startDate?: string;
        endDate?: string;
        schedules: { days: string[]; startTime: string; endTime: string }[];
        sections: { sectionName: string; instructorId?: string; instructorName?: string }[];
    }, user: UserContext) {
        // Branch admin can only create for their own branch
        const branchId = (user.role === 'BRANCH_ADMIN' || user.role === 'INSTRUCTOR')
            ? user.branchId
            : data.branchId;

        // Validate course belongs to this tenant (and branch if scoped)
        const courseWhere: any = { id: data.courseId, tenantId: user.tenantId };
        if (branchId) courseWhere.branchId = branchId;
        const course = await prisma.course.findFirst({ where: courseWhere });
        if (!course) {
            throw Object.assign(new Error('Course not found in this branch'), { status: 400 });
        }

        // Conflict detection: check if any assigned instructor has overlapping schedule
        await this.checkScheduleConflicts(data.schedules, data.sections, branchId);

        return repo.createRoster({
            tenantId: user.tenantId,
            courseId: data.courseId,
            name: data.name,
            branchId,
            type: (data.type as any) || 'WEEKLY',
            createdBy: user.userId,
            startDate: data.startDate ? new Date(data.startDate) : undefined,
            endDate: data.endDate ? new Date(data.endDate) : undefined,
            schedules: data.schedules,
            sections: data.sections,
        });
    }

    async getRosters(user: { tenantId: string; branchId?: string; role: string }, startDate?: string, endDate?: string) {
        return repo.findRosters(
            user.tenantId,
            (user.role === 'BRANCH_ADMIN' || user.role === 'INSTRUCTOR') ? user.branchId : undefined,
            startDate ? new Date(startDate) : undefined,
            endDate ? new Date(endDate) : undefined
        );
    }

    async getRosterById(id: string) {
        const roster = await repo.findRosterById(id);
        if (!roster) throw Object.assign(new Error('Roster not found'), { status: 404 });
        return roster;
    }

    async updateRoster(id: string, data: any, user: { tenantId: string; branchId?: string; role: string }) {
        const roster = await this.getRosterById(id);
        // Ownership check
        if (roster.tenantId !== user.tenantId) {
            throw Object.assign(new Error('Not authorized'), { status: 403 });
        }
        if ((user.role === 'BRANCH_ADMIN' || user.role === 'INSTRUCTOR') && roster.branchId !== user.branchId) {
            throw Object.assign(new Error('Not authorized for this branch'), { status: 403 });
        }

        // Conflict detection on update if schedules/sections changed
        if (data.schedules && data.sections) {
            await this.checkScheduleConflicts(data.schedules, data.sections, roster.branchId, id);
        }

        const payload = { ...data };
        if (data.startDate) payload.startDate = new Date(data.startDate);
        if (data.endDate) payload.endDate = new Date(data.endDate);
        return repo.updateRoster(id, payload);
    }

    async deleteRoster(id: string, user: { tenantId: string; branchId?: string; role: string }) {
        const roster = await this.getRosterById(id);
        if (roster.tenantId !== user.tenantId) {
            throw Object.assign(new Error('Not authorized'), { status: 403 });
        }
        if ((user.role === 'BRANCH_ADMIN' || user.role === 'INSTRUCTOR') && roster.branchId !== user.branchId) {
            throw Object.assign(new Error('Not authorized for this branch'), { status: 403 });
        }
        return repo.deleteRoster(id);
    }

    async getInstructorSchedule(userId: string, branchId?: string) {
        return repo.findRostersByInstructor(userId, branchId);
    }

    async getTodaySchedule(branchId: string | undefined, tenantId: string, date?: string, instructorId?: string) {
        const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const targetDate = date ? new Date(date) : new Date();
        const today = dayNames[targetDate.getDay()];

        // Normalize to start of day for date range comparison
        const dayStart = new Date(targetDate);
        dayStart.setHours(0, 0, 0, 0);

        const dateFilter = {
            OR: [
                { startDate: null, endDate: null },
                { startDate: { lte: dayStart }, endDate: { gte: dayStart } },
                { startDate: { lte: dayStart }, endDate: null },
                { startDate: null, endDate: { gte: dayStart } },
            ],
        };

        let where: any;

        if (instructorId) {
            // Instructor: show rosters they're assigned to OR courses they created
            // For WEEKLY rosters, ignore date range (they repeat every week)
            where = {
                ...(tenantId ? { tenantId } : {}),
                status: 'ACTIVE',
                AND: [
                    {
                        OR: [
                            { type: 'WEEKLY' },
                            dateFilter,
                        ],
                    },
                    {
                        OR: [
                            { sections: { some: { instructorId } } },
                            { course: { createdBy: instructorId } },
                        ],
                    },
                ],
            };
        } else {
            // Branch admin / Vendor — also treat WEEKLY as always valid
            where = {
                tenantId,
                status: 'ACTIVE',
                OR: [
                    { type: 'WEEKLY' },
                    dateFilter,
                ],
            };
            if (branchId) where.branchId = branchId;
        }

        const rosters = await prisma.roster.findMany({
            where,
            include: {
                course: { select: { name: true, category: true } },
                schedules: true,
                sections: {
                    include: { instructor: { select: { firstName: true, lastName: true } } },
                },
            },
        });

        return rosters
            .flatMap(r =>
                r.schedules
                    .filter(s => s.days.includes(today))
                    .map(s => {
                        const section = r.sections[0];
                        return {
                            rosterId: r.id,
                            courseName: r.course.name,
                            courseCategory: r.course.category,
                            sectionName: section?.sectionName || '',
                            instructorName: section?.instructorName ||
                                (section?.instructor ? `${section.instructor.firstName} ${section.instructor.lastName}` : 'Unassigned'),
                            startTime: s.startTime,
                            endTime: s.endTime,
                        };
                    })
            )
            .sort((a, b) => a.startTime.localeCompare(b.startTime));
    }

    async getStudentRoster(tenantId: string | undefined, userId: string, startDate?: string, endDate?: string) {
        return repo.findRostersForStudent(
            tenantId,
            userId,
            startDate ? new Date(startDate) : undefined,
            endDate ? new Date(endDate) : undefined
        );
    }

    async getRosterEnrolledStudents(rosterId: string) {
        const roster = await this.getRosterById(rosterId);
        const enrollments = await prisma.enrollment.findMany({
            where: { courseId: roster.courseId, status: 'ACTIVE' },
            include: {
                student: {
                    include: { user: { select: { firstName: true, lastName: true, email: true } } }
                }
            }
        });
        return enrollments.map(en => ({
            id: en.studentId,
            name: `${en.student.user.firstName} ${en.student.user.lastName}`,
            email: en.student.user.email,
            status: 'Enrolled'
        }));
    }

    /**
     * Checks if any instructor in the sections already has a roster with overlapping days/times.
     */
    private async checkScheduleConflicts(
        schedules: { days: string[]; startTime: string; endTime: string }[],
        sections: { instructorId?: string }[],
        branchId?: string | null,
        excludeRosterId?: string
    ) {
        const instructorIds = sections.map(s => s.instructorId).filter(Boolean) as string[];
        if (instructorIds.length === 0) return;

        // Get all active rosters where these instructors are assigned
        const existingRosters = await prisma.roster.findMany({
            where: {
                status: 'ACTIVE',
                ...(excludeRosterId ? { id: { not: excludeRosterId } } : {}),
                sections: { some: { instructorId: { in: instructorIds } } },
            },
            include: {
                schedules: true,
                sections: { select: { instructorId: true } },
            },
        });

        for (const existing of existingRosters) {
            const existingInstructors = existing.sections.map(s => s.instructorId).filter(Boolean);
            const overlappingInstructors = instructorIds.filter(id => existingInstructors.includes(id));
            if (overlappingInstructors.length === 0) continue;

            // Check day + time overlap
            for (const newSchedule of schedules) {
                for (const existingSchedule of existing.schedules) {
                    const commonDays = newSchedule.days.filter(d => existingSchedule.days.includes(d));
                    if (commonDays.length === 0) continue;

                    // Time overlap check (string comparison works for HH:mm format)
                    if (newSchedule.startTime < existingSchedule.endTime && newSchedule.endTime > existingSchedule.startTime) {
                        throw Object.assign(
                            new Error(`Schedule conflict: Instructor already assigned on ${commonDays.join(', ')} at ${existingSchedule.startTime}-${existingSchedule.endTime}`),
                            { status: 409 }
                        );
                    }
                }
            }
        }
    }
}
