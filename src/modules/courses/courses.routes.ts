import { Router } from 'express';
import { CoursesController } from './courses.controller';
import { authJwt, optionalAuthJwt } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { createCourseSchema, updateCourseSchema } from './courses.validation';

const router = Router();
const controller = new CoursesController();

// Public routes (with optional auth for tenant-aware filtering)
router.get('/', optionalAuthJwt, controller.getAllCourses);

// Protected routes (Vendor/Admin/SuperAdmin) — specific routes before dynamic /:id
router.get('/my-courses', authJwt, controller.getMyCourses);
router.post('/', authJwt, validate(createCourseSchema), controller.createCourse);

// Dynamic param routes
router.get('/:id', optionalAuthJwt, controller.getCourseById);
router.put('/:id', authJwt, validate(updateCourseSchema), controller.updateCourse);
router.delete('/:id', authJwt, controller.deleteCourse);

export default router;
