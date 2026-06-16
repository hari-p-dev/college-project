import { Router } from 'express';
import { PaymentsController } from './payments.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new PaymentsController();

router.post('/webhook', ctrl.stripeWebhook);

router.get('/my', authJwt, requireRole('STUDENT', 'GUEST_STUDENT', 'PARENT'), ctrl.getStudentPayments);
router.get('/:id', authJwt, requireRole('STUDENT', 'GUEST_STUDENT', 'PARENT', 'VENDOR', 'BRANCH_ADMIN'), ctrl.getPaymentDetails);
router.post('/complete-course-payment', authJwt, requireRole('STUDENT', 'GUEST_STUDENT', 'PARENT'), ctrl.completePayment);
router.post('/create-intent', authJwt, requireRole('STUDENT', 'GUEST_STUDENT', 'PARENT'), ctrl.createIntent);

export default router;
