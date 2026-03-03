import { Request, Response } from 'express';
import { CoursesService } from './courses.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new CoursesService();

export class CoursesController {
    // Course handlers
}
