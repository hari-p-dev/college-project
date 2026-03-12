import { Request, Response } from 'express';
import { PaymentsService } from './payments.service';
import { success, asyncHandler } from '../../shared/utils/response';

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
}
