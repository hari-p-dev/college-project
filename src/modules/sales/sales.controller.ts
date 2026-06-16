import { Request, Response } from 'express';
import { SalesService } from './sales.service';

const service = new SalesService();

export class SalesController {
    async getSales(req: Request, res: Response) {
        try {
            const user = (req as any).user;
            const tenantId = user.tenantId;
            const branchId = user.role === 'BRANCH_ADMIN' ? user.branchId : undefined;
            const result = await service.getSalesData(tenantId, branchId);
            res.json({ success: true, data: result.salesData, totalRevenue: result.totalRevenue });
        } catch (err: any) {
            res.status(err.status || 500).json({ success: false, error: err.message });
        }
    }

    async sendReminder(req: Request, res: Response) {
        try {
            const { enrollmentId } = req.body;
            const tenantId = (req as any).user.tenantId;
            const result = await service.sendPaymentReminder(enrollmentId, tenantId);
            res.json(result);
        } catch (err: any) {
            res.status(err.status || 500).json({ success: false, error: err.message });
        }
    }
}
