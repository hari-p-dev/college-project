import { SalesRepository } from './sales.repository';
import { sendPaymentReminderEmail } from '../../shared/utils/mailer';
import { env } from '../../shared/config/env';

const repo = new SalesRepository();

export class SalesService {
    async getSalesData(tenantId: string, branchId?: string) {
        const enrollments = await repo.findEnrolledStudents(tenantId, branchId);
        
        const salesData = enrollments.map((en: any) => {
            const payment = en.student.payments?.find((p: any) => 
                p.courseId === en.course.id || (p.amount === en.course.fee && !p.courseId)
            );
            
            return {
                id: en.id,
                name: `${en.student.user.firstName} ${en.student.user.lastName}`,
                email: en.student.user.email,
                phone: en.student.user.phone,
                amountPaid: payment?.status === 'COMPLETED' ? payment.amount : (payment?.status === 'PENDING' ? 0 : null),
                datePaid: payment?.paidAt ? payment.paidAt.toLocaleDateString() : null,
                status: payment?.status === 'COMPLETED' ? 'paid' : 'unpaid',
                courseName: en.course.name,
                courseId: en.course.id,
                studentId: en.student.id
            };
        });

        return salesData;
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
