import { Router } from 'express';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { ROLES } from '../../shared/constants';
import { ExamProctoringController } from './exam-proctoring.controller';
import {
  registerSessionSchema,
  startSessionSchema,
  logViolationSchema,
  saveSnapshotSchema,
  submitExamSchema,
  reviewSessionSchema,
} from './exam-proctoring.validation';

const router = Router();
const ctrl = new ExamProctoringController();

// ── Student routes ────────────────────────────────────────────────────────────
const studentAuth = [authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT)];

router.post('/register',   ...studentAuth, validate(registerSessionSchema), ctrl.register.bind(ctrl));
router.post('/start/:sessionId', ...studentAuth, validate(startSessionSchema), ctrl.start.bind(ctrl));
router.post('/violation/:sessionId', ...studentAuth, validate(logViolationSchema), ctrl.logViolation.bind(ctrl));
router.post('/snapshot/:sessionId', ...studentAuth, validate(saveSnapshotSchema), ctrl.saveSnapshot.bind(ctrl));
router.post('/submit/:sessionId', ...studentAuth, validate(submitExamSchema), ctrl.submit.bind(ctrl));
router.get('/session/:sessionId', ...studentAuth, ctrl.getStatus.bind(ctrl));
router.get('/attempts/:lessonId', ...studentAuth, ctrl.getAttempts.bind(ctrl));
router.get('/mcq-status/:lessonId', ...studentAuth, ctrl.getMcqStatus.bind(ctrl));
router.post('/mcq-request-retake/:lessonId', ...studentAuth, ctrl.requestRetake.bind(ctrl));

// ── Admin routes (vendor + branch admin + super admin) ────────────────────────
const adminAuth = [authJwt, requireRole(ROLES.VENDOR, ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN)];

router.get('/admin/sessions', ...adminAuth, ctrl.listForReview.bind(ctrl));
router.get('/admin/sessions/:sessionId', ...adminAuth, ctrl.getDetail.bind(ctrl));
router.patch('/admin/sessions/:sessionId/review', ...adminAuth, validate(reviewSessionSchema), ctrl.review.bind(ctrl));
router.post('/admin/retest-grant', ...adminAuth, ctrl.grantRetest.bind(ctrl));
router.get('/admin/retest-grants', ...adminAuth, ctrl.listRetestGrants.bind(ctrl));
router.get('/admin/reports/course/:courseId', ...adminAuth, ctrl.getCourseReport.bind(ctrl));

export default router;
