import { Router } from 'express';
import { PaymentsController } from './payments.controller';
import { authJwt } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new PaymentsController();

router.get('/my', authJwt, ctrl.getStudentPayments);
router.get('/:id', authJwt, ctrl.getPaymentDetails);
router.post('/complete-course-payment', authJwt, ctrl.completePayment);

export default router;
