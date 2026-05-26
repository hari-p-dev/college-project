import { Request, Response } from 'express';
import { EnrollmentsService } from './enrollments.service';
import { success, asyncHandler } from '../../shared/utils/response';
import prisma from '../../db/prisma';

const service = new EnrollmentsService();

export class EnrollmentsController {
    enroll = asyncHandler(async (req: Request, res: Response) => {
        const { courseId, isPayLater } = req.body;
        const result = await service.enroll(req.user!.userId, courseId, isPayLater);
        res.status(201).json(success(result, 'Enrollment successful'));
    });

    getMyEnrollments = asyncHandler(async (req: Request, res: Response) => {
        const student = await prisma.student.findUnique({
            where: { userId: req.user!.userId }
        });

        if (!student) {
            throw Object.assign(new Error('Student record not found'), { status: 404 });
        }

        const data = await service.getMyEnrollments(student.id);
        res.json(success(data));
    });

    updateProgress = asyncHandler(async (req: Request, res: Response) => {
        const user = (req as any).user;
        const courseId = req.params.courseId as string;
        const { progress } = req.body;
        const student = await prisma.student.findUnique({ where: { userId: user.userId } });
        if (!student) throw Object.assign(new Error('Student not found'), { status: 404 });
        await service.updateProgress(student.id, courseId, progress);
        res.json(success(null, 'Progress updated'));
    });

    cancelEnrollment = asyncHandler(async (req: Request, res: Response) => {
        const courseId = req.params.courseId as string;
        const result = await service.cancelEnrollment(req.user!.userId, courseId);
        res.json(success(result, 'Enrollment cancelled successfully'));
    });
}
