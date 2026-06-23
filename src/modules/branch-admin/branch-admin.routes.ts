import { Router } from 'express';
import { VendorController } from '../vendor/vendor.controller';
import { InstructorController } from '../instructor/instructor.controller';
import { InstructorApplicationService } from '../instructor/instructor-application.service';
import { CoursesController } from '../courses/courses.controller';
import { RosterController } from '../roster/roster.controller';
import { DepartmentsController } from '../departments/departments.controller';
import { SalesController } from '../sales/sales.controller';
import { ExamProctoringController } from '../exam-proctoring/exam-proctoring.controller';
import { authJwt, requireRole, requireActiveSubscription, requireActiveBranch } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { vendorUpdateProfileSchema } from '../vendor/vendor.validation';
import { createRosterSchema, updateRosterSchema } from '../roster/roster.validation';
import { createDepartmentSchema, updateDepartmentSchema } from '../departments/departments.validation';
import { createCourseSchema, updateCourseSchema } from '../courses/courses.validation';
import { sendReminderSchema } from '../sales/sales.validation';
import { reviewSessionSchema } from '../exam-proctoring/exam-proctoring.validation';
import { asyncHandler, success } from '../../shared/utils/response';

const router = Router();
const vendorCtrl = new VendorController();
const instructorCtrl = new InstructorController();
const coursesCtrl = new CoursesController();
const rosterCtrl = new RosterController();
const deptCtrl = new DepartmentsController();
const salesCtrl = new SalesController();
const examCtrl = new ExamProctoringController();
const appService = new InstructorApplicationService();

// All branch-admin routes require auth + BRANCH_ADMIN role + active subscription
router.use(authJwt);
router.use(requireRole('BRANCH_ADMIN'));
router.use(requireActiveSubscription);
router.use(requireActiveBranch);

// Profile
router.get('/profile', vendorCtrl.getProfile);
router.patch('/profile', validate(vendorUpdateProfileSchema), vendorCtrl.updateProfile);

// Dashboard
router.get('/dashboard', vendorCtrl.getDashboard);

// Instructors
router.get('/instructors', vendorCtrl.getInstructors);
router.get('/branch-staff', instructorCtrl.getBranchStaff);
router.post('/instructors/create', instructorCtrl.createInstructor);
router.put('/instructors/:id', instructorCtrl.updateInstructor);
router.post('/instructors/:id/reset-password', instructorCtrl.resetPassword);

// Instructor Applications
router.get('/instructor-applications', asyncHandler(async (req, res) => {
  const { tenantId } = req.user!;
  const { status } = req.query;
  const apps = await appService.getApplications(tenantId!, status as string);
  res.json(success(apps, 'Applications retrieved'));
}));
router.get('/instructor-applications/:id', asyncHandler(async (req, res) => {
  const app = await appService.getApplicationById(req.params.id as string);
  res.json(success(app, 'Application retrieved'));
}));
router.patch('/instructor-applications/:id/approve', asyncHandler(async (req, res) => {
  const { branchId, departmentId } = req.body;
  if (!branchId || !departmentId) throw Object.assign(new Error('branchId and departmentId are required'), { status: 400 });
  const result = await appService.approve(req.params.id as string, { branchId, departmentId });
  res.json(success(result, 'Application approved'));
}));
router.patch('/instructor-applications/:id/reject', asyncHandler(async (req, res) => {
  const { rejectionRemarks } = req.body;
  if (!rejectionRemarks) throw Object.assign(new Error('Rejection remarks are required'), { status: 400 });
  const result = await appService.reject(req.params.id as string, rejectionRemarks);
  res.json(success(result, 'Application rejected'));
}));

// Departments
router.post('/departments', validate(createDepartmentSchema), deptCtrl.create);
router.get('/departments', deptCtrl.getAll);
router.get('/departments/:id', deptCtrl.getById);
router.patch('/departments/:id', validate(updateDepartmentSchema), deptCtrl.update);
router.delete('/departments/:id', deptCtrl.delete);

// Sales
router.get('/sales', salesCtrl.getSales);
router.post('/sales/invite', validate(sendReminderSchema), salesCtrl.sendReminder);

// Roster
router.get('/roster/schedule', rosterCtrl.getTodaySchedule);
router.post('/roster', validate(createRosterSchema), rosterCtrl.createRoster);
router.get('/roster', rosterCtrl.getRosters);
router.get('/roster/:id', rosterCtrl.getRosterById);
router.get('/roster/:id/students', rosterCtrl.getRosterStudents);
router.patch('/roster/:id', validate(updateRosterSchema), rosterCtrl.updateRoster);
router.delete('/roster/:id', rosterCtrl.deleteRoster);

// Courses
router.post('/courses', validate(createCourseSchema), coursesCtrl.createCourse);
router.patch('/courses/review/:id', coursesCtrl.reviewCourse);
router.put('/courses/:id', validate(updateCourseSchema), coursesCtrl.updateCourse);
router.delete('/courses/:id', coursesCtrl.deleteCourse);

// Exam Reviews
router.get('/exam/sessions', examCtrl.listForReview.bind(examCtrl));
router.get('/exam/sessions/:sessionId', examCtrl.getDetail.bind(examCtrl));
router.patch('/exam/sessions/:sessionId/review', validate(reviewSessionSchema), examCtrl.review.bind(examCtrl));
router.post('/exam/retest-grant', examCtrl.grantRetest.bind(examCtrl));
router.get('/exam/retest-grants', examCtrl.listRetestGrants.bind(examCtrl));
router.get('/exam/reports/course/:courseId', examCtrl.getCourseReport.bind(examCtrl));

// Branches (read only for branch admin)
router.get('/branches', asyncHandler(async (req, res) => {
  const { BranchesController } = await import('../branches/branches.controller');
  const ctrl = new BranchesController();
  return ctrl.getAll(req, res, () => {});
}));

export default router;
