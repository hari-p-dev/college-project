import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import swaggerJsdoc from 'swagger-jsdoc';

import superAdminRoutes from './modules/superadmin/superadmin.routes';
import vendorRoutes from './modules/vendor/vendor.routes';
import studentRoutes from './modules/student/student.routes';
import coursesRoutes from './modules/courses/courses.routes';
import rosterRoutes from './modules/roster/roster.routes';
import enrollmentsRoutes from './modules/enrollments/enrollments.routes';
import paymentsRoutes from './modules/payments/payments.routes';
import uploadRoutes from './modules/upload/upload.routes';
import salesRoutes from './modules/sales/sales.routes';
import departmentsRoutes from './modules/departments/departments.routes';
import instructorRoutes from './modules/instructor/instructor.routes';
import authRoutes from './modules/auth/auth.routes';
import noteRoutes from './modules/notes/note.routes';
import branchesRoutes from './modules/branches/branches.routes';
import branchAdminRoutes from './modules/branch-admin/branch-admin.routes';
import examProctoringRoutes from './modules/exam-proctoring/exam-proctoring.routes';
import captchaRoutes from './modules/captcha/captcha.routes';
import parentRoutes from './modules/parent/parent.routes';
import locationsRoutes from './modules/locations/locations.routes';
import attendanceRoutes from './modules/attendance/attendance.routes';
import { errorHandler } from './shared/middleware/errorHandler';
import path from 'path';

const app = express();

// Middleware
const whitelist = [
  'http://localhost:5173',
  'http://localhost:3000',
  ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',').map(o => o.trim()) : []),
];
const corsOptions = {
  origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
    if (!origin || whitelist.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
};
app.use(cors(corsOptions));
app.use(helmet({ crossOriginResourcePolicy: false }));
if (process.env.NODE_ENV === 'production') {
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 1000, standardHeaders: true, legacyHeaders: false }));
}
app.use(express.json({
  verify: (req: any, _res, buf) => {
    if (req.originalUrl.startsWith('/api/payments/webhook')) {
      req.rawBody = buf;
    }
  }
}));
app.use(express.urlencoded({ extended: true }));

// Serve static uploaded files
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Swagger
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: { title: 'Learn2Drive API', version: '1.0.0' },
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
  },
  apis: ['./src/modules/**/*.swagger.ts'],
});
if (process.env.NODE_ENV !== 'production') {
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}
export { swaggerSpec };

// Health check
app.get('/api/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// Routes
app.use('/api/super-admin', superAdminRoutes);
app.use('/api/vendor', vendorRoutes);
app.use('/api/student', studentRoutes);
app.use('/api/courses', coursesRoutes);
app.use('/api/roster', rosterRoutes);
app.use('/api/enrollments', enrollmentsRoutes);
app.use('/api/payments', paymentsRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/notes', noteRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/departments', departmentsRoutes);
app.use('/api/instructor', instructorRoutes);
app.use('/api/branches', branchesRoutes);
app.use('/api/branch', branchAdminRoutes);
app.use('/api/exam', examProctoringRoutes);
app.use('/api/captcha', captchaRoutes);
app.use('/api/parent', parentRoutes);
app.use('/api/locations', locationsRoutes);
app.use('/api/attendance', attendanceRoutes);

// Global error handler
app.use(errorHandler);

export default app;
