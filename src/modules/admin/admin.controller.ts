import { Request, Response } from 'express';
import { AdminService } from './admin.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new AdminService();

export class AdminController {
  /**
   * @swagger
   * /api/admin/register:
   *   post:
   *     summary: Register a new school with admin
   *     tags: [Admin]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [schoolName, schoolEmail, schoolPhone, schoolAddress, adminName, adminEmail, password]
   *             properties:
   *               schoolName:
   *                 type: string
   *               schoolEmail:
   *                 type: string
   *               schoolPhone:
   *                 type: string
   *               schoolAddress:
   *                 type: string
   *               adminName:
   *                 type: string
   *               adminEmail:
   *                 type: string
   *               password:
   *                 type: string
   *     responses:
   *       201:
   *         description: School registered, pending approval
   */
  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await service.register(req.body);
    res.status(201).json(success(result, 'School registered. Awaiting super admin approval.'));
  });

  /**
   * @swagger
   * /api/admin/login:
   *   post:
   *     summary: Admin login
   *     tags: [Admin]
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
   */
  login = asyncHandler(async (req: Request, res: Response) => {
    const { email, password } = req.body;
    const data = await service.login(email, password);
    res.json(success(data, 'Login successful'));
  });

  /**
   * @swagger
   * /api/admin/profile:
   *   get:
   *     summary: Get admin profile
   *     tags: [Admin]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: Admin profile
   */
  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getProfile(req.user!.userId);
    res.json(success(data));
  });
}
