import { Request, Response } from 'express';
import { RosterService } from './roster.service';
import { asyncHandler } from '../../shared/utils/response';

const service = new RosterService();

export class RosterController {
    createRoster = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user;
        const roster = await service.createRoster({ ...req.body, tenantId });
        res.status(201).json({ success: true, data: roster });
    });

    getRosters = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user;
        const { startDate, endDate } = req.query;
        const rosters = await service.getRosters(tenantId, startDate as string, endDate as string);
        res.json({ success: true, data: rosters });
    });

    getRosterById = asyncHandler(async (req: Request, res: Response) => {
        const roster = await service.getRosterById(req.params.id as string);
        res.json({ success: true, data: roster });
    });

    updateRoster = asyncHandler(async (req: Request, res: Response) => {
        const roster = await service.updateRoster(req.params.id as string, req.body);
        res.json({ success: true, data: roster });
    });

    deleteRoster = asyncHandler(async (req: Request, res: Response) => {
        await service.deleteRoster(req.params.id as string);
        res.json({ success: true, message: 'Roster deleted successfully' });
    });

    getRosterStudents = asyncHandler(async (req: Request, res: Response) => {
        const students = await service.getRosterEnrolledStudents(req.params.id as string);
        res.json({ success: true, data: students });
    });
}
