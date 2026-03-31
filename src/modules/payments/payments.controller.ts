import { Request, Response } from 'express';
import { PaymentsService } from './payments.service';
import { success, asyncHandler } from '../../shared/utils/response';
import { handleStripeWebhook } from '../../shared/stripe/stripe.webhook';

const service = new PaymentsService();

export class PaymentsController {
    getStudentPayments = asyncHandler(async (req: Request, res: Response) => {
        const data = await service.getStudentPayments(req.user!.userId);
        res.json(success(data));
    });

    getPaymentDetails = asyncHandler(async (req: Request, res: Response) => {
        const data = await service.getPaymentDetails(req.params.id as string);
        if (!data) {
            return res.status(404).json({ message: 'Payment not found' });
        }
        res.json(success(data));
    });

    completePayment = asyncHandler(async (req: Request, res: Response) => {
        const { courseId } = req.body;
        const data = await service.completeCoursePayment(req.user!.userId, courseId);
        res.json(success(data));
    });

    /**
     * POST /payments/create-intent
     * Creates a Stripe PaymentIntent and returns clientSecret for the frontend.
     * Body: { courseId: string }
     */
    createIntent = asyncHandler(async (req: Request, res: Response) => {
        const { courseId } = req.body;
        if (!courseId) {
            return res.status(400).json({ message: 'courseId is required' });
        }
        const data = await service.createPaymentIntent(req.user!.userId, courseId);
        res.json(success(data, 'Payment intent created'));
    });

    /**
     * POST /payments/webhook
     * Stripe calls this endpoint after payment events.
     * Must use express.raw() middleware (NOT express.json()) for signature verification.
     */
    stripeWebhook = handleStripeWebhook;
}
