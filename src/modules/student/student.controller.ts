import { Request, Response } from 'express';
import { StudentService } from './student.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new StudentService();

export class StudentController {
  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await service.register(req.body);
    res.status(201).json(success(result, 'Registration successful'));
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const data = await service.login(email, password);
    res.json(success(data, 'Login successful'));
  });

  verifyOtp = asyncHandler(async (req: Request, res: Response) => {
    const { email, otp } = req.body;
    const data = await service.verifyOtp(email, otp);
    res.json(success(data, 'Email verified successfully'));
  });

  resendOtp = asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.body;
    const data = await service.resendOtp(email);
    res.json(success(data, 'OTP resent successfully'));
  });

  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getProfile(req.user!.userId);
    res.json(success(data));
  });

  getDashboard = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getDashboard(req.user!.userId);
    res.json(success(data));
  });

  checkEmail = asyncHandler(async (req: Request, res: Response) => {
    const { email } = req.query;
    if (!email) throw Object.assign(new Error('Email is required'), { status: 400 });
    const data = await service.checkEmailAvailability(email as string);
    res.json(success(data, 'Email is available'));
  });
}
