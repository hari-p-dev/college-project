import { Router } from 'express';
import { InstructorController } from './instructor.controller';
import { InstructorApplicationService } from './instructor-application.service';
import { RosterController } from '../roster/roster.controller';
import { DepartmentsController } from '../departments/departments.controller';
import { authJwt, requireRole, requireActiveSubscription, requireActiveBranch } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';
import { asyncHandler, success } from '../../shared/utils/response';

const router = Router();
const ctrl = new InstructorController();
const rosterCtrl = new RosterController();
const deptCtrl = new DepartmentsController();
const appService = new InstructorApplicationService();

// Public route — no auth
router.post('/apply', asyncHandler(async (req, res) => {
  const result = await appService.apply(req.body);
  res.status(201).json(success(result, 'Application submitted successfully'));
}));

router.post('/login', ctrl.login);

router.use(authJwt);
router.use(requireActiveSubscription);
router.use(requireActiveBranch);

// Instructor-only routes (their own dashboard/profile)
router.get('/departments', requireRole(ROLES.INSTRUCTOR), deptCtrl.getAll);
router.get('/profile', requireRole(ROLES.INSTRUCTOR), ctrl.getProfile);
router.patch('/profile', requireRole(ROLES.INSTRUCTOR), ctrl.updateProfile);
router.get('/stats', requireRole(ROLES.INSTRUCTOR), ctrl.getDashboardStats);
router.get('/rosters', requireRole(ROLES.INSTRUCTOR), ctrl.getMyRosters);
router.get('/roster/schedule', requireRole(ROLES.INSTRUCTOR), rosterCtrl.getTodaySchedule);
router.get('/my-students', requireRole(ROLES.INSTRUCTOR), ctrl.getMyStudents);
router.get('/department/staff', requireRole(ROLES.INSTRUCTOR), ctrl.getDepartmentStaff);
router.get('/branch-staff', requireRole(ROLES.INSTRUCTOR), ctrl.getBranchStaff);
router.post('/switch-branch', requireRole(ROLES.INSTRUCTOR), ctrl.switchBranch);

// Management routes (vendor manages instructors)
router.post('/create', requireRole(ROLES.VENDOR), ctrl.createInstructor);
router.put('/:id', requireRole(ROLES.VENDOR), ctrl.updateInstructor);
router.post('/:id/reset-password', requireRole(ROLES.VENDOR), ctrl.resetPassword);

export default router;
