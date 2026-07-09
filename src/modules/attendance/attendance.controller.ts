import { Request, Response } from 'express';
import { AttendanceService } from './attendance.service';
import { asyncHandler, success } from '../../shared/utils/response';
import prisma from '../../db/prisma';

const service = new AttendanceService();

export class AttendanceController {
  submitAttendance = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, userId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const data = await service.submitAttendance(String(req.params.courseId), userId, tenantId, req.body);
    res.json(success(data, 'Attendance recorded successfully'));
  });

  getByDate = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const { date } = req.query;
    if (!date) throw Object.assign(new Error('Date query parameter is required'), { status: 400 });
    const data = await service.getAttendanceByDate(String(req.params.courseId), tenantId, String(date));
    res.json(success(data, 'Attendance retrieved'));
  });

  getStudentHistory = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const courseId = req.query.courseId ? String(req.query.courseId) : undefined;
    const data = await service.getStudentHistory(String(req.params.studentId), tenantId, courseId);
    res.json(success(data, 'Attendance history retrieved'));
  });

  updateNotes = asyncHandler(async (req: Request, res: Response) => {
    const { userId } = req.user!;
    const student = await prisma.student.findUnique({ where: { userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });
    const data = await service.updateStudentNotes(String(req.params.id), student.id, req.body.studentNotes);
    res.json(success(data, 'Notes updated'));
  });
}
