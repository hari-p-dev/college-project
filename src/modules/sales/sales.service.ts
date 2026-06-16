import { SalesRepository } from './sales.repository';
import { sendPaymentReminderEmail } from '../../shared/utils/mailer';
import { env } from '../../shared/config/env';
import prisma from '../../db/prisma';

const repo = new SalesRepository();

export class SalesService {
    async getSalesData(tenantId: string, branchId?: string) {
        const enrollments = await repo.findEnrolledStudents(tenantId, branchId);

        // Find parent-assigned children to exclude
        const studentUserIds = enrollments.map((en: any) => en.student.userId);
        const childLinks = await prisma.parentStudent.findMany({
            where: { studentUserId: { in: studentUserIds }, verified: true },
            select: { studentUserId: true, parentUserId: true },
        });

        // Find parent students enrolled in same courses
        const parentUserIds = [...new Set(childLinks.map(l => l.parentUserId))];
        const parentStudents = parentUserIds.length > 0
            ? await prisma.student.findMany({ where: { userId: { in: parentUserIds } }, select: { id: true, userId: true } })
            : [];
        const parentStudentIds = parentStudents.map(p => p.id);
        const courseIds = [...new Set(enrollments.map((en: any) => en.courseId))];
        const parentEnrollments = parentStudentIds.length > 0
            ? await prisma.enrollment.findMany({
                where: { studentId: { in: parentStudentIds }, courseId: { in: courseIds } },
                select: { studentId: true, courseId: true },
              })
            : [];

        // Build set of child enrollments to exclude (child + course where parent also enrolled)
        const excludeSet = new Set<string>();
        const parentAssignedSet = new Set<string>();
        for (const link of childLinks) {
            const parentStudent = parentStudents.find(p => p.userId === link.parentUserId);
            if (!parentStudent) continue;
            const childEnrolls = enrollments.filter((en: any) => en.student.userId === link.studentUserId);
            for (const ce of childEnrolls) {
                if (parentEnrollments.some(pe => pe.studentId === parentStudent.id && pe.courseId === ce.courseId)) {
                    excludeSet.add(`${ce.student.userId}_${ce.courseId}`);
                    parentAssignedSet.add(`${link.parentUserId}_${ce.courseId}`);
                }
            }
        }

        const salesData = enrollments
            .filter((en: any) => !excludeSet.has(`${en.student.userId}_${en.courseId}`))
            .map((en: any) => {
                const payment = en.student.payments?.find((p: any) => 
                    p.courseId === en.course.id || (p.amount === en.course.fee && !p.courseId)
                );
                
                return {
                    id: en.id,
                    name: `${en.student.user.firstName} ${en.student.user.lastName}`,
                    email: en.student.user.email,
                    phone: en.student.user.phone,
                    role: en.student.user.role || 'STUDENT',
                    amountPaid: payment?.status === 'COMPLETED' ? payment.amount : (payment?.status === 'PENDING' ? 0 : null),
                    datePaid: payment?.paidAt ? payment.paidAt.toLocaleDateString() : null,
                    status: payment?.status === 'COMPLETED' ? 'paid' : 'unpaid',
                    courseName: en.course.name,
                    courseId: en.course.id,
                    studentId: en.student.id,
                    assignedToChild: parentAssignedSet.has(`${en.student.userId}_${en.courseId}`),
                };
            });

        // Compute total revenue from displayed sales entries
        const totalRevenue = salesData.reduce((sum: number, s: any) => sum + (s.amountPaid || 0), 0);

        return { salesData, totalRevenue };
    }

    async sendPaymentReminder(enrollmentId: string, tenantId: string) {
        const enrollment = await repo.findEnrollmentById(enrollmentId);
        if (!enrollment) throw Object.assign(new Error('Enrollment not found'), { status: 404 });
        if (enrollment.tenantId !== tenantId) throw Object.assign(new Error('Forbidden: Not authorized to access this enrollment'), { status: 403 });

        const student = enrollment.student;
        const user = student.user;
        const course = enrollment.course;

        // Assuming frontend URL matches localhost:5173 for development
        const loginUrl = `${env.CLIENT_URL || 'http://localhost:5173'}/login`;

        await sendPaymentReminderEmail({
            toEmail: user.email,
            studentName: `${user.firstName} ${user.lastName}`,
            courseName: course.name,
            amount: course.fee,
            loginUrl
        });

        return { success: true, message: 'Reminder sent' };
    }
}
