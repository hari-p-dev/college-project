import { Router } from 'express';
import { StudentController } from './student.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { studentRegisterSchema, studentLoginSchema, studentUpdateProfileSchema } from './student.validation';
import { ROLES } from '../../shared/constants';

const router = Router();
const ctrl = new StudentController();

router.get('/check-email', ctrl.checkEmail);
router.post('/register', validate(studentRegisterSchema), ctrl.register);
router.post('/login', validate(studentLoginSchema), ctrl.login);
router.post('/verify-otp', ctrl.verifyOtp);
router.post('/resend-otp', ctrl.resendOtp);
router.get('/profile', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), ctrl.getProfile);
router.get('/dashboard', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), ctrl.getDashboard);
router.get('/roster', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), ctrl.getRoster);
router.patch('/profile', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), validate(studentUpdateProfileSchema), ctrl.updateProfile);
router.post('/lessons/:lessonId/complete', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), ctrl.completeLesson);
router.post('/lessons/:lessonId/mcq-submit', authJwt, requireRole(ROLES.STUDENT), ctrl.submitMcq);
router.get('/courses/:courseId/completions', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), ctrl.getCompletedLessons);
router.get('/certificates', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT), ctrl.getCertificates);
router.get('/profile', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.getProfile);
router.get('/dashboard', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.getDashboard);
router.get('/roster', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.getRoster);
router.patch('/profile', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), validate(studentUpdateProfileSchema), ctrl.updateProfile);
router.post('/lessons/:lessonId/complete', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.completeLesson);
router.post('/lessons/:lessonId/mcq-submit', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.submitMcq);
router.get('/courses/:courseId/completions', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.getCompletedLessons);
router.get('/certificates', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.getCertificates);

export default router;
