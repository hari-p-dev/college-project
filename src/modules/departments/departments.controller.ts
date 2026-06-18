import { Request, Response } from 'express';
import { DepartmentsService } from './departments.service';
import { asyncHandler, success } from '../../shared/utils/response';

const service = new DepartmentsService();

export class DepartmentsController {
  create = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role } = req.user!;
    
    // If Branch Admin, override the provided branchId to be their own
    const effectiveBranchId = role === 'BRANCH_ADMIN' ? branchId : req.body.branchId;
    
    const dept = await service.create({ ...req.body, tenantId, branchId: effectiveBranchId });
    return res.status(201).json(success(dept, 'Department created successfully'));
  });

  getAll = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role } = req.user!;
    
    // Branch-scoped users should only read departments from their own branch.
    const effectiveBranchId = role === 'BRANCH_ADMIN' || role === 'INSTRUCTOR'
      ? branchId
      : (req.query.branchId as string || branchId);
    
    const depts = await service.getAll(tenantId!, effectiveBranchId as string);
    return res.json(success(depts, 'Departments retrieved successfully'));
  });

  getById = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId, branchId, role } = req.user!;
    const effectiveBranchId = role === 'BRANCH_ADMIN' || role === 'INSTRUCTOR' ? branchId : undefined;
    const dept = await service.getById(req.params.id as string, tenantId as string, effectiveBranchId);
    return res.json(success(dept, 'Department retrieved successfully'));
  });

  update = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    const dept = await service.update(req.params.id as string, tenantId as string, req.body);
    return res.json(success(dept, 'Department updated successfully'));
  });

  delete = asyncHandler(async (req: Request, res: Response) => {
    const { tenantId } = req.user!;
    await service.delete(req.params.id as string, tenantId as string);
    return res.json(success(null, 'Department deleted successfully'));
  });
}
