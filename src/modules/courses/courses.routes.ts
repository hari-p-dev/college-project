import { Router } from 'express';
import { CoursesController } from './courses.controller';
import { authJwt } from '../../shared/middleware/authJwt';

const router = Router();
const controller = new CoursesController();

// Public routes
router.get('/', controller.getAllCourses);
router.get('/:id', controller.getCourseById);

// Protected routes (Vendor/Admin/SuperAdmin)
router.post('/', authJwt, controller.createCourse);
router.put('/:id', authJwt, controller.updateCourse);
router.delete('/:id', authJwt, controller.deleteCourse);

export default router;
