import { Request, Response } from 'express';
import { AuthService } from './auth.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new AuthService();

export class AuthController {
    // Shared auth handlers
}
