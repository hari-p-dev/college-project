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

  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getProfile(req.user!.userId);
    res.json(success(data));
  });

  getDashboard = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getDashboard(req.user!.userId);
    res.json(success(data));
  });
}
