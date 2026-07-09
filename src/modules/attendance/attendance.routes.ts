import { Router } from 'express';
import { AttendanceController } from './attendance.controller';
import { authJwt, requireRole, requireActiveSubscription } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { submitAttendanceSchema, updateNotesSchema } from './attendance.validation';

const router = Router();
const ctrl = new AttendanceController();

// Submit attendance for a course (instructor/vendor/branch admin)
router.post('/:courseId', authJwt, requireRole('VENDOR', 'BRANCH_ADMIN', 'INSTRUCTOR'), requireActiveSubscription, validate(submitAttendanceSchema), ctrl.submitAttendance);

// Get attendance by date for a course
router.get('/:courseId', authJwt, requireRole('VENDOR', 'BRANCH_ADMIN', 'INSTRUCTOR'), requireActiveSubscription, ctrl.getByDate);

// Get student attendance history
router.get('/student/:studentId', authJwt, requireActiveSubscription, ctrl.getStudentHistory);

// Student updates their own notes
router.patch('/:id/notes', authJwt, requireRole('STUDENT'), validate(updateNotesSchema), ctrl.updateNotes);

export default router;
