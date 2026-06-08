import { Router } from 'express';
import { InstructorController } from './instructor.controller';
import { InstructorApplicationService } from './instructor-application.service';
import { authJwt, requireRole, requireActiveSubscription, requireActiveBranch } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';
import { asyncHandler, success } from '../../shared/utils/response';

const router = Router();
const ctrl = new InstructorController();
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
router.use(requireRole(ROLES.INSTRUCTOR, ROLES.VENDOR, ROLES.SUPER_ADMIN, ROLES.BRANCH_ADMIN));

router.get('/stats', ctrl.getDashboardStats);
router.get('/rosters', ctrl.getMyRosters);
router.get('/my-students', ctrl.getMyStudents);
router.get('/department/staff', ctrl.getDepartmentStaff);
router.get('/branch-staff', ctrl.getBranchStaff);
router.post('/create', ctrl.createInstructor);
router.post('/switch-branch', ctrl.switchBranch);
router.put('/:id', ctrl.updateInstructor);
router.post('/:id/reset-password', ctrl.resetPassword);

export default router;
