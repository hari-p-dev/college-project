import { Request, Response } from 'express';
import { BranchesService } from './branches.service';
import { asyncHandler, success } from '../../shared/utils/response';

const service = new BranchesService();

export class BranchesController {
    create = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user as { tenantId: string };
        const branch = await service.create({ ...req.body, tenantId });
        return res.status(201).json(success(branch, 'Branch created successfully'));
    });

    getAll = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user as { tenantId: string };
        const branches = await service.getAll(tenantId);
        return res.json(success(branches, 'Branches retrieved successfully'));
    });

    getById = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user as { tenantId: string };
        const branch = await service.getById(req.params.id as string, tenantId as string);
        return res.json(success(branch, 'Branch details retrieved successfully'));
    });

    update = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user as { tenantId: string };
        const branch = await service.update(req.params.id as string, tenantId as string, req.body);
        return res.json(success(branch, 'Branch updated successfully'));
    });

    delete = asyncHandler(async (req: Request, res: Response) => {
        const { tenantId } = (req as any).user as { tenantId: string };
        await service.delete(req.params.id as string, tenantId as string);
        return res.json(success(null, 'Branch deleted successfully'));
    });
}
