import { Request, Response } from 'express';
import { StudentService } from './student.service';
import { success, asyncHandler } from '../../shared/utils/response';
import { RosterService } from '../roster/roster.service';
import { StudentRepository } from './student.repository';
import prisma from '../../db/prisma';
import { verifyCaptcha } from '../../shared/utils/captcha';

const service = new StudentService();
const rosterService = new RosterService();
const repo = new StudentRepository();

export class StudentController {
  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await service.register(req.body);
    res.status(201).json(success(result, 'Registration successful'));
  });

  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password, captchaId, captchaValue } = req.body;
    // Verify CAPTCHA before processing credentials
    if (!verifyCaptcha(captchaId, captchaValue)) {
      return res.status(400).json({ success: false, message: 'Invalid CAPTCHA. Please try again.' });
    }
    const data = await service.login(email, password);
    const { email, password, requiredRole } = req.body;
    const data = await service.login(email, password, requiredRole);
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

  getRoster = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, userId } = req.user!;
    const { startDate, endDate } = req.query;
    const data = await rosterService.getStudentRoster(tenantId, userId, startDate as string, endDate as string);
    res.json(success(data));
  });

  completeLesson = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.user!;
    const { lessonId } = req.params;
    const completion = await service.completeLesson(userId, lessonId as string);
    res.json(success(completion, 'Lesson marked as completed'));
  });

  submitMcq = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.user!;
    const { lessonId } = req.params;
    const submission = await service.submitMcq(userId, lessonId as string, req.body);
    res.json(success(submission, 'MCQ assessment submitted successfully'));
  });

  updateProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.updateProfile(req.user!.userId, req.body);
    res.json(success(data, 'Profile updated successfully'));
  });

  getCompletedLessons = asyncHandler(async (req: Request, res: Response) => {
    const courseId = req.params.courseId as string;
    const student = await prisma.student.findUnique({ where: { userId: req.user!.userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });
    const records = await repo.getCompletions(student.id, courseId);
    res.json(success(records.map((r: any) => r.lessonId)));
  });

  getCertificates = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getCertificates(req.user!.userId);
    res.json(success(data));
  });
}
