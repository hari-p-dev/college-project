import { Request, Response } from 'express';
import { LocationsService } from './locations.service';
import { asyncHandler, success } from '../../shared/utils/response';

const service = new LocationsService();

export class LocationsController {
  getLocations = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const effectiveBranchId = role === 'BRANCH_ADMIN' ? branchId : (req.query.branchId as string);
    const data = await service.getLocations(tenantId, effectiveBranchId || undefined);
    res.json(success(data, 'Training locations retrieved'));
  });

  createLocation = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const data = await service.createLocation(tenantId, req.body);
    res.status(201).json(success(data, 'Training location created'));
  });

  updateLocation = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    const data = await service.updateLocation(String(req.params.id), tenantId, req.body);
    res.json(success(data, 'Training location updated'));
  });

  deleteLocation = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    if (!tenantId) throw Object.assign(new Error('Tenant access required'), { status: 403 });
    await service.deleteLocation(String(req.params.id), tenantId);
    res.json(success(null, 'Training location deleted'));
  });
}
