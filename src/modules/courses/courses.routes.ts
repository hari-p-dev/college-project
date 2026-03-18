import { Router } from 'express';
import { CoursesController } from './courses.controller';
import { authJwt } from '../../shared/middleware/authJwt';

const router = Router();
const controller = new CoursesController();

// Public routes
router.get('/', controller.getAllCourses);

// Protected routes (Vendor/Admin/SuperAdmin) — specific routes before dynamic /:id
router.get('/my-courses', authJwt, controller.getMyCourses);
router.post('/', authJwt, controller.createCourse);

// Dynamic param routes
router.get('/:id', authJwt, controller.getCourseById);
router.put('/:id', authJwt, controller.updateCourse);
router.delete('/:id', authJwt, controller.deleteCourse);

export default router;
