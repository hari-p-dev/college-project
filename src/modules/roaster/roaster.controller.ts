import { Request, Response } from 'express';
import { RoasterService } from './roaster.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new RoasterService();

export class RoasterController {
    // Roaster handlers
}
