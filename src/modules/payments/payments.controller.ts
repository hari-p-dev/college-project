import { Request, Response } from 'express';
import { PaymentsService } from './payments.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new PaymentsService();

export class PaymentsController {
    // Payment handlers
}
