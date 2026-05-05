import { CoursesRepository, CreateCourseData } from './courses.repository';
import prisma from '../../db/prisma';
import { sendCourseStatusEmail } from '../../shared/utils/mailer';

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

    async getAll(filters: { tenantId?: string; branchId?: string; isActive?: boolean; status?: any; eligibility?: any; createdBy?: string } = {}) {
        // If status is not provided and it's a student/guest view, default to APPROVED
        const finalFilters = { ...filters };
        if (finalFilters.status === 'ALL') {
            delete finalFilters.status;
        } else if (!finalFilters.status && finalFilters.isActive === true) {
            finalFilters.status = 'APPROVED';
        }
        return repo.findAll(finalFilters);
    }

    async getVendorCourses(tenantId: string) {
        // Vendors should see all their courses regardless of approval status
        return repo.findAll({ tenantId, isActive: true });
    }

    async approveStatus(id: string, tenantId: string | null, status: 'APPROVED' | 'REJECTED', remarks?: string, branchId?: string | null) {
        const course = await prisma.course.findUnique({
            where: { id },
            include: { creator: true }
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
            status: status as any, 
            rejectionRemarks: remarks,
            isActive: status === 'APPROVED' 
        } as any);

        // Notify instructor
        if (course.creator && course.creator.email) {
            sendCourseStatusEmail(course.creator.email, course.creator.firstName, course.name, status, remarks)
                .catch(err => console.error('Failed to send course status email:', err));
        }

        return result;
    }

    async getById(id: string) {
        return repo.findById(id);
    }

    async update(id: string, tenantId: string, data: Partial<CreateCourseData>) {
        const existing = await repo.findById(id);
        if (!existing) throw Object.assign(new Error('Course not found'), { status: 404 });
        
        // Super Admins can update any course, others must own it
        if (tenantId && existing.tenantId !== tenantId) {
            throw Object.assign(new Error('Forbidden: Not authorized to update this course'), { status: 403 });
        }
        return repo.update(id, data as Omit<CreateCourseData, 'tenantId'>);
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
