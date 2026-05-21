import { CourseStatus, EnrollmentStatus, UserRole } from '@prisma/client';
import { CoursesRepository, CreateCourseData } from './courses.repository';
import prisma from '../../db/prisma';
import { sendCourseStatusEmail, sendBranchAdminCourseApprovalEmail, sendBranchAdminCourseRejectionEmail } from '../../shared/utils/mailer';

const repo = new CoursesRepository();

export class CoursesService {
    async create(data: CreateCourseData) {
        if (!data.createdBy) {
            throw Object.assign(new Error('Course creator (createdBy) is required'), { status: 400 });
        }
        // Business logic: If created by an INSTRUCTOR, status must be PENDING
        // (This should be enforced by the controller passing the user context)
        return repo.create(data);
    }

    async getAll(filters: { tenantId?: string; branchId?: string; isActive?: boolean; status?: CourseStatus | 'ALL'; eligibility?: import('@prisma/client').Eligibility; createdBy?: string; user?: { userId: string; role: string } | null; page?: number; limit?: number } = {}) {
        const { user, ...restFilters } = filters;

        // If status is not provided and it's a student/guest view, default to APPROVED
        const finalFilters: any = { ...restFilters };
        if (finalFilters.status === 'ALL') {
            delete finalFilters.status;
        } else if (!finalFilters.status && finalFilters.isActive === true) {
            finalFilters.status = CourseStatus.APPROVED;
        }

        // Age-based filtering for logged-in students
        let studentAge: number | null = null;
        if (user && (user.role === 'STUDENT' || user.role === 'GUEST_STUDENT')) {
            const student = await prisma.student.findUnique({
                where: { userId: user.userId },
                select: { dateOfBirth: true }
            });
            if (student?.dateOfBirth) {
                const birth = new Date(student.dateOfBirth);
                const today = new Date();
                studentAge = today.getFullYear() - birth.getFullYear();
                const m = today.getMonth() - birth.getMonth();
                if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) studentAge--;
            }
        }

        const { courses, total } = await repo.findAll(finalFilters);

        // Filter by age eligibility for students
        let filtered = courses;
        if (studentAge !== null) {
            filtered = courses.filter(c => {
                if (!c.minAge && !c.maxAge) return true;
                if (c.minAge && studentAge! < c.minAge) return false;
                if (c.maxAge && studentAge! > c.maxAge) return false;
                return true;
            });
        }

        // Add enrollment counts
        const counts = await prisma.enrollment.groupBy({
            by: ['courseId'],
            where: { courseId: { in: filtered.map(c => c.id) }, status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PENDING] } },
            _count: true
        });
        const countMap = Object.fromEntries(counts.map(c => [c.courseId, c._count]));

        const data = filtered.map(c => ({
            ...c,
            enrollmentCount: countMap[c.id] || 0,
            isFull: c.maxStudents ? (countMap[c.id] || 0) >= c.maxStudents : false
        }));

        return { data, total, page: filters.page || 0, limit: filters.limit || 0 };
    }

    async getVendorCourses(tenantId: string) {
        // Vendors should see all their courses regardless of approval status
        const { courses } = await repo.findAll({ tenantId, isActive: true });
        
        const counts = await prisma.enrollment.groupBy({
            by: ['courseId'],
            where: { courseId: { in: courses.map(c => c.id) }, status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PENDING] } },
            _count: true
        });
        const countMap = Object.fromEntries(counts.map(c => [c.courseId, c._count]));

        return courses.map(c => ({
            ...c,
            enrollmentCount: countMap[c.id] || 0,
            isFull: c.maxStudents ? (countMap[c.id] || 0) >= c.maxStudents : false,
            fillRate: c.maxStudents ? ((countMap[c.id] || 0) / c.maxStudents) * 100 : 0
        }));
    }

    async approveStatus(id: string, tenantId: string | null, status: 'APPROVED' | 'REJECTED', remarks?: string, branchId?: string | null) {
        const course = await prisma.course.findUnique({
            where: { id },
            include: { creator: true, branch: true }
        });

        if (!course) {
            throw Object.assign(new Error('Course not found'), { status: 404 });
        }

        // Only enforce tenantId check if the reviewer is NOT a Super Admin (tenantId is provided)
        if (tenantId !== null && course.tenantId !== tenantId) {
            throw Object.assign(new Error('Forbidden: Not authorized to review this course'), { status: 403 });
        }

        // If Branch Admin, ensure course belongs to their branch
        if (branchId && course.branchId !== branchId) {
            throw Object.assign(new Error('Forbidden: Not authorized to review courses outside your branch'), { status: 403 });
        }

        const result = await repo.update(id, { 
            status, 
            rejectionRemarks: remarks,
            isActive: true // Keep active even if rejected so instructor can see/edit
        });

        // Notify relevant parties
        if (status === CourseStatus.APPROVED) {
            const creator = course.creator;
            const branch = course.branch;

            if (creator && creator.role === UserRole.INSTRUCTOR) {
                // 1. Notify Instructor
                if (creator.email) {
                    sendCourseStatusEmail(creator.email, creator.firstName, course.name, 'APPROVED', remarks)
                        .catch(err => console.error('Failed to send instructor approval email:', err));
                }

                // 2. Notify Branch Admin (via Branch Email or Branch Admin Users)
                const instructorName = `${creator.firstName} ${creator.lastName || ''}`.trim();
                if (branch?.email) {
                    sendBranchAdminCourseApprovalEmail(branch.email, 'Branch Admin', instructorName, course.name)
                        .catch(err => console.error('Failed to send branch email:', err));
                } else if (branch?.id) {
                    // Fallback: Find all users with BRANCH_ADMIN role in this branch
                    prisma.user.findMany({
                        where: { branchId: branch.id, role: UserRole.BRANCH_ADMIN },
                        select: { email: true, firstName: true }
                    }).then(admins => {
                        admins.forEach(admin => {
                            sendBranchAdminCourseApprovalEmail(admin.email, admin.firstName, instructorName, course.name)
                                .catch(err => console.error('Failed to send branch admin email:', err));
                        });
                    });
                }
            } else if (creator && creator.role === UserRole.BRANCH_ADMIN) {
                // Notify only the Branch Admin (creator)
                if (creator.email) {
                    sendCourseStatusEmail(creator.email, creator.firstName, course.name, 'APPROVED', remarks)
                        .catch(err => console.error('Failed to send branch admin approval email:', err));
                }
            } else {
                // Default: Notify creator
                if (creator?.email) {
                    sendCourseStatusEmail(creator.email, creator.firstName, course.name, 'APPROVED', remarks)
                        .catch(err => console.error('Failed to send creator approval email:', err));
                }
            }
        } else if (status === CourseStatus.REJECTED) {
            const creator = course.creator;
            const branch = course.branch;

            if (creator && creator.role === UserRole.INSTRUCTOR) {
                // 1. Notify Instructor
                if (creator.email) {
                    sendCourseStatusEmail(creator.email, creator.firstName, course.name, 'REJECTED', remarks)
                        .catch(err => console.error('Failed to send instructor rejection email:', err));
                }

                // 2. Notify Branch Admin
                const instructorName = `${creator.firstName} ${creator.lastName || ''}`.trim();
                if (branch?.email) {
                    sendBranchAdminCourseRejectionEmail(branch.email, 'Branch Admin', instructorName, course.name, remarks)
                        .catch(err => console.error('Failed to send branch rejection email:', err));
                } else if (branch?.id) {
                    // Fallback: Find all users with BRANCH_ADMIN role in this branch
                    prisma.user.findMany({
                        where: { branchId: branch.id, role: UserRole.BRANCH_ADMIN },
                        select: { email: true, firstName: true }
                    }).then(admins => {
                        admins.forEach(admin => {
                            sendBranchAdminCourseRejectionEmail(admin.email, admin.firstName, instructorName, course.name, remarks)
                                .catch(err => console.error('Failed to send branch admin rejection email:', err));
                        });
                    });
                }
            } else {
                // For Branch Admin or other roles, only notify the creator
                if (creator && creator.email) {
                    sendCourseStatusEmail(creator.email, creator.firstName, course.name, 'REJECTED', remarks)
                        .catch(err => console.error('Failed to send rejection email:', err));
                }
            }
        }

        return result;
    }

    async getById(id: string) {
        const course = await repo.findById(id);
        const enrollmentCount = await prisma.enrollment.count({
            where: { courseId: id, status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.PENDING] } }
        });
        return {
            ...course,
            enrollmentCount,
            isFull: course.maxStudents ? enrollmentCount >= course.maxStudents : false,
            fillRate: course.maxStudents ? (enrollmentCount / course.maxStudents) * 100 : 0
        };
    }

    async update(id: string, tenantId: string, data: any) {
        const existing = await repo.findById(id);
        if (!existing) throw Object.assign(new Error('Course not found'), { status: 404 });
        
        // Super Admins can update any course, others must own it
        if (tenantId && existing.tenantId !== tenantId) {
            throw Object.assign(new Error('Forbidden: Not authorized to update this course'), { status: 403 });
        }

        // Prevent reactivation of courses deactivated by super admin
        if (data.isActive === true && (existing as any).deactivatedBySuperAdmin) {
            throw Object.assign(new Error('This course was deactivated by the Super Admin and cannot be reactivated. Please contact the Super Admin.'), { status: 403 });
        }

        return repo.update(id, data);
    }

    async delete(id: string, tenantId: string) {
        const existing = await repo.findById(id);
        if (!existing) throw Object.assign(new Error('Course not found'), { status: 404 });
        
        // Super Admins can delete any course, others must own it
        if (tenantId && existing.tenantId !== tenantId) {
            throw Object.assign(new Error('Forbidden: Not authorized to delete this course'), { status: 403 });
        }
        return repo.delete(id);
    }

    async hardDelete(id: string) {
        return repo.hardDelete(id);
    }

    async isMcqLocked(courseId: string, studentId: string, lessonId?: string) {
        const course = await repo.findById(courseId) as any;
        if (!course) return true;

        const allLessons = course.chapters.flatMap((c: any) => c.lessons);
        const requiredLessons = allLessons.filter((l: any) => l.type === 'VIDEO' || l.type === 'PPT');

        if (requiredLessons.length === 0) return false;

        const currentIdx = allLessons.findIndex((l: any) => l.id === lessonId);
        
        // If no lessonId provided, default to the broad check
        if (currentIdx === -1) {
            const completions = await prisma.lessonCompletion.findMany({
                where: {
                    studentId,
                    lessonId: { in: requiredLessons.map((l: any) => l.id) }
                }
            });
            return completions.length < requiredLessons.length;
        }

        // For a specific lesson, we ONLY care about required lessons appearing BEFORE it
        const previousRequired = requiredLessons.filter((l: any) => {
            const lIdx = allLessons.findIndex((prev: any) => prev.id === l.id);
            return lIdx < currentIdx;
        });

        if (previousRequired.length === 0) return false;

        const completions = await prisma.lessonCompletion.findMany({
            where: {
                studentId,
                lessonId: { in: previousRequired.map((l: any) => l.id) }
            }
        });

        return completions.length < previousRequired.length;
    }

    // Helper to generate group and label from category if needed
    static getCategoryMetadata(category: string) {
        // e.g. "Teen Driver ED" -> group: "Teen", label: "Driver Education"
        const parts = category.split(' ');
        return {
            group: parts[0] || 'General',
            label: category
        };
    }

    async isCoursePaid(studentId: string, courseId: string) {
        const course = await repo.findById(courseId);
        if (!course) return false;

        const payment = await prisma.payment.findFirst({
            where: {
                studentId,
                tenantId: course.tenantId,
                OR: [
                    { courseId: course.id },
                    { amount: course.fee, courseId: null } // Fallback for testing data
                ],
                status: 'COMPLETED'
            },
            orderBy: { createdAt: 'desc' }
        });

        return !!payment;
    }
}
