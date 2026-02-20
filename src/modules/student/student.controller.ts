import { Request, Response } from 'express';
import { StudentService } from './student.service';
import { success, asyncHandler } from '../../shared/utils/response';

const service = new StudentService();

export class StudentController {
  /**
   * @swagger
   * /api/student/register:
   *   post:
   *     summary: Student registration
   *     tags: [Student]
   *     requestBody:
   *       required: true
   *       content:
   *         application/json:
   *           schema:
   *             type: object
   *             required: [name, email, phone, password, tenantId]
   *             properties:
   *               name:
   *                 type: string
   *               email:
   *                 type: string
   *               phone:
   *                 type: string
   *               password:
   *                 type: string
   *               tenantId:
   *                 type: string
   *               dateOfBirth:
   *                 type: string
   *               address:
   *                 type: string
   *     responses:
   *       201:
   *         description: Registration successful
   */
  register = asyncHandler(async (req: Request, res: Response) => {
    const result = await service.register(req.body);
    res.status(201).json(success(result, 'Registration successful'));
  });

  /**
   * @swagger
   * /api/student/login:
   *   post:
   *     summary: Student login
   *     tags: [Student]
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
   * /api/student/profile:
   *   get:
   *     summary: Get student profile
   *     tags: [Student]
   *     security:
   *       - bearerAuth: []
   *     responses:
   *       200:
   *         description: Student profile
   */
  getProfile = asyncHandler(async (req: Request, res: Response) => {
    const data = await service.getProfile(req.user!.userId);
    res.json(success(data));
  });
}
