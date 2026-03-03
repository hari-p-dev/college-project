import { Request, Response } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new EnrollmentsService();

export class EnrollmentsController {
    // Enrollment handlers
}
