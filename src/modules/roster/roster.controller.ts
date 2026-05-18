import { Request, Response } from 'express';
import { RosterService } from './roster.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new RosterService();

export class RosterController {
    createRoster = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId, userId, branchId, role } = req.user!;
        const roster = await service.createRoster(req.body, { tenantId: tenantId!, userId, branchId, role });
        res.status(201).json({ success: true, data: roster });
    });

    getRosters = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId, branchId, role } = req.user!;
        const { startDate, endDate } = req.query;
        const rosters = await service.getRosters(
            { tenantId: tenantId!, branchId, role },
            startDate as string,
            endDate as string
        );
        res.json({ success: true, data: rosters });
    });

    getRosterById = asyncHandler(async (req: Request, res: Response) => {
        const roster = await service.getRosterById(req.params.id as string);
        res.json({ success: true, data: roster });
    });

    updateRoster = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId, branchId, role } = req.user!;
        const roster = await service.updateRoster(req.params.id as string, req.body, { tenantId: tenantId!, branchId, role });
        res.json({ success: true, data: roster });
    });

    deleteRoster = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId, branchId, role } = req.user!;
        await service.deleteRoster(req.params.id as string, { tenantId: tenantId!, branchId, role });
        res.json({ success: true, message: 'Roster deleted successfully' });
    });

    getRosterStudents = asyncHandler(async (req: Request, res: Response) => {
        const students = await service.getRosterEnrolledStudents(req.params.id as string);
        res.json({ success: true, data: students });
    });

    getInstructorSchedule = asyncHandler(async (req: Request, res: Response) => {
        const { userId, branchId } = req.user!;
        const rosters = await service.getInstructorSchedule(userId, branchId);
        res.json({ success: true, data: rosters });
    });

    getTodaySchedule = asyncHandler(async (req: Request, res: Response) => {
        const { branchId, role, tenantId, userId } = req.user!;
        const date = req.query.date as string | undefined;
        const data = await service.getTodaySchedule(
            role === 'VENDOR' ? undefined : branchId,
            tenantId || '',
            date,
            role === 'INSTRUCTOR' ? userId : undefined
        );
        res.json({ success: true, data });
    });
}
