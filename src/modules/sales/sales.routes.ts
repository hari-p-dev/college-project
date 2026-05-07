import { Router } from 'express';
import { SalesController } from './sales.controller';
import { authJwt as authenticate, requireRole as authorize } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';
import { validate } from '../../shared/middleware/validate';
import { sendReminderSchema } from './sales.validation';

const router = Router();
const controller = new SalesController();

// Vendors, Branch Admins, and Super Admins can view sales
router.get('/', authenticate, authorize(ROLES.VENDOR, ROLES.BRANCH_ADMIN, ROLES.SUPER_ADMIN), controller.getSales);
router.post('/invite', authenticate, authorize(ROLES.VENDOR, ROLES.BRANCH_ADMIN, ROLES.SUPER_ADMIN), validate(sendReminderSchema), controller.sendReminder);

export default router;
