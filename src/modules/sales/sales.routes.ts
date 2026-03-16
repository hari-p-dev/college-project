import { Router } from 'express';
import { SalesController } from './sales.controller';
import { authJwt as authenticate, requireRole as authorize } from '../../shared/middleware/authJwt';
import { ROLES } from '../../shared/constants';
import { validate } from '../../shared/middleware/validate';
import { sendReminderSchema } from './sales.validation';

const router = Router();
const controller = new SalesController();

// Only Vendors can manage sales/reminders
router.get('/', authenticate, authorize(ROLES.VENDOR), controller.getSales);
router.post('/invite', authenticate, authorize(ROLES.VENDOR), validate(sendReminderSchema), controller.sendReminder);

export default router;
