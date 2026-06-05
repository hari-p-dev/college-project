import { Router } from 'express';
import { CoursesController } from './courses.controller';
import { authJwt, optionalAuthJwt, requireRole } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';
import { validate } from '../../shared/middleware/validate';
import { createCourseSchema, updateCourseSchema } from './courses.validation';

const router = Router();
const controller = new CoursesController();

// Public routes (with optional auth for tenant-aware filtering)
router.get('/', optionalAuthJwt, controller.getAllCourses);

// Protected routes (Vendor/Admin/SuperAdmin) — specific routes before dynamic /:id
router.get('/my-courses', authJwt, controller.getMyCourses);
router.post('/', authJwt, requireRole(ROLES.INSTRUCTOR, ROLES.VENDOR, ROLES.BRANCH_ADMIN), validate(createCourseSchema), controller.createCourse);
router.patch('/review/:id', authJwt, requireRole(ROLES.VENDOR, ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN), controller.reviewCourse);

// Dynamic param routes
router.get('/:id', optionalAuthJwt, controller.getCourseById);
router.put('/:id', authJwt, requireRole(ROLES.INSTRUCTOR, ROLES.VENDOR, ROLES.BRANCH_ADMIN), validate(updateCourseSchema), controller.updateCourse);
router.delete('/:id', authJwt, requireRole(ROLES.INSTRUCTOR, ROLES.VENDOR, ROLES.BRANCH_ADMIN), controller.deleteCourse);

export default router;
