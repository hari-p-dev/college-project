import { Request, Response } from 'express';
import { VendorService } from './vendor.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new VendorService();

export class VendorController {
  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await service.register(req.body);
    res.status(201).json(success(result, 'Vendor registered. Awaiting super admin approval.'));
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
}
