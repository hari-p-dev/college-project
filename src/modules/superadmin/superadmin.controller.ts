import { Request, Response } from 'express';
import { SuperAdminService } from './superadmin.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new SuperAdminService();

export class SuperAdminController {
  /**
   * @swagger
   * /api/super-admin/login:
   *   post:
   *     summary: Super Admin login
   *     tags: [SuperAdmin]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [email, password]
   *             properties:
   *               email:
   *                 type: string
   *               password:
   *                 type: string
   *     responses:
   *       200:
   *         description: Login successful
   *       401:
   *         description: Invalid credentials
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const data = await service.login(email, password);
    res.json(success(data, 'Login successful'));
  });

  /**
   * @swagger
   * /api/super-admin/schools:
   *   get:
   *     summary: Get all schools
   *     tags: [SuperAdmin]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: query
   *         name: status
   *         schema:
   *           type: string
   *           enum: [PENDING, ACTIVE, INACTIVE, SUSPENDED]
   *     responses:
   *       200:
   *         description: List of schools
   */
  getSchools = asyncHandler(async (req: Request, res: Response) => {
    const schools = await service.getSchools(req.query.status as string);
    res.json(success(schools));
  });

  /**
   * @swagger
   * /api/super-admin/stats:
   *   get:
   *     summary: Get platform stats
   *     tags: [SuperAdmin]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: Platform statistics
   */
  getStats = asyncHandler(async (_req: Request, res: Response) => {
    const stats = await service.getStats();
    res.json(success(stats));
  });

  /**
   * @swagger
   * /api/super-admin/schools/{id}/approve:
   *   post:
   *     summary: Approve a school
   *     tags: [SuperAdmin]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [subscriptionFee]
   *             properties:
   *               subscriptionFee:
   *                 type: number
   *     responses:
   *       200:
   *         description: School approved
   */
  approveSchool = asyncHandler(async (req: Request, res: Response) => {
    const { subscriptionFee } = req.body;
    if (!subscriptionFee) {
      res.status(400).json({ success: false, message: 'Subscription fee is required' });
      return;
    }
    const school = await service.approveSchool(String(req.params.id), parseFloat(subscriptionFee));
    res.json(success(school, 'School approved successfully'));
  });

  /**
   * @swagger
   * /api/super-admin/schools/{id}/reject:
   *   post:
   *     summary: Reject a school
   *     tags: [SuperAdmin]
   *     security:
   *       - bearerAuth: []
   *     parameters:
   *       - in: path
   *         name: id
   *         required: true
   *         schema:
   *           type: string
   *     requestBody:
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             properties:
   *               rejectionRemarks:
   *                 type: string
   *     responses:
   *       200:
   *         description: School rejected
   */
  rejectSchool = asyncHandler(async (req: Request, res: Response) => {
    const school = await service.rejectSchool(String(req.params.id), req.body.rejectionRemarks);
    res.json(success(school, 'School rejected'));
  });
}
