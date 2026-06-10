import { PaymentsRepository } from './payments.repository';
import prisma from '../../db/prisma';
import stripe from '../../shared/stripe/stripe.client';

const repo = new PaymentsRepository();

export class PaymentsService {
    async getStudentPayments(userId: string) {
        const student = await prisma.student.findUnique({
            where: { userId }
        });
        if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });
        return repo.findManyByStudent(student.id);
    }

    async getPaymentDetails(paymentId: string) {
        return repo.findById(paymentId);
    }

    async completeCoursePayment(userId: string, courseId: string) {
        const student = await prisma.student.findUnique({
            where: { userId }
        });
        if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

        const course = await prisma.course.findUnique({
            where: { id: courseId }
        });
        if (!course) throw Object.assign(new Error('Course not found'), { status: 404 });

        const payment = await repo.findPendingForCourse(student.id, course.tenantId, course.id, course.fee);
        if (!payment) throw Object.assign(new Error('No pending payment found for this course'), { status: 404 });

        const result = await repo.updateStatus(payment.id, 'COMPLETED', new Date());

        // Upgrade user to full STUDENT status (only if currently GUEST_STUDENT)
        const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
        if (user?.role === 'GUEST_STUDENT') {
            await prisma.user.update({
                where: { id: userId },
                data: { role: 'STUDENT' }
            });
        }

        return result;
    }

    /**
     * Creates a Stripe PaymentIntent for a course enrollment.
     * Returns { clientSecret, paymentId, amount } to the frontend.
     * The frontend uses Stripe.js to confirm the payment with the card details.
     * After success, Stripe webhook fires payment_intent.succeeded → marks payment COMPLETED.
     *
     * Test Card: 4242 4242 4242 4242 (any future date, any CVC)
     */
    async createPaymentIntent(userId: string, courseId: string) {
        const student = await prisma.student.findUnique({
            where: { userId },
            include: { user: true }
        });
        if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

        const course = await prisma.course.findUnique({
            where: { id: courseId }
        });
        if (!course) throw Object.assign(new Error('Course not found'), { status: 404 });

        // Check if already enrolled with a completed payment
        const existingCompletedPayment = await prisma.payment.findFirst({
            where: {
                studentId: student.id,
                tenantId: course.tenantId,
                courseId: course.id,
                status: 'COMPLETED'
            }
        });
        if (existingCompletedPayment) {
            throw Object.assign(new Error('Course already paid for'), { status: 409 });
        }

        // Find existing pending payment or create a new one
        let payment = await repo.findPendingForCourse(student.id, course.tenantId, course.id, course.fee);

        // If there's already a Stripe PaymentIntent for this pending payment, reuse it
        if (payment?.stripePaymentIntentId) {
            const existingPi = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
            if (existingPi.status === 'requires_payment_method' || existingPi.status === 'requires_confirmation') {
                return {
                    clientSecret: existingPi.client_secret,
                    paymentId: payment.id,
                    amount: course.fee,
                };
            }
        }

        // Create Stripe PaymentIntent (amount in cents)
        const amountInCents = Math.round(course.fee * 100);
        const paymentIntent = await stripe.paymentIntents.create({
            amount: amountInCents,
            currency: 'usd',
            description: `Course: ${course.name}`,
            metadata: {
                courseId: course.id,
                courseName: course.name,
                studentId: student.id,
                tenantId: course.tenantId,
                userId,
            },
            automatic_payment_methods: { enabled: true },
        });

        // Create or update the Payment record with the PaymentIntent ID
        if (payment) {
            await prisma.payment.update({
                where: { id: payment.id },
                data: { stripePaymentIntentId: paymentIntent.id }
            });
        } else {
            // Create enrollment + payment record if not yet enrolled
            const days = course.durationDays || 90;
            const expirationDate = new Date(Date.now() + days * 86400000);

            // Upsert enrollment
            const existingEnrollment = await prisma.enrollment.findFirst({
                where: { studentId: student.id, courseId: course.id }
            });
            if (!existingEnrollment) {
                await prisma.enrollment.create({
                    data: {
                        tenantId: course.tenantId,
                        studentId: student.id,
                        courseId: course.id,
                        status: 'ACTIVE',
                        progress: 0,
                        expirationDate,
                    }
                });
            }

            payment = await prisma.payment.create({
                data: {
                    tenantId: course.tenantId,
                    studentId: student.id,
                    courseId: course.id,
                    amount: course.fee,
                    status: 'PENDING',
                    paymentMethod: 'stripe',
                    stripePaymentIntentId: paymentIntent.id,
                }
            });
        }

        return {
            clientSecret: paymentIntent.client_secret,
            paymentId: payment!.id,
            amount: course.fee,
        };
    }
}
