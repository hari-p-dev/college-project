import { Router } from 'express';
import express from 'express';
import { PaymentsController } from './payments.controller';
import { authJwt } from '../../shared/middleware/authJwt';

const router = Router();
const ctrl = new PaymentsController();

router.post('/webhook', ctrl.stripeWebhook);

router.get('/my', authJwt, ctrl.getStudentPayments);
router.get('/:id', authJwt, ctrl.getPaymentDetails);
router.post('/complete-course-payment', authJwt, ctrl.completePayment);
router.post('/create-intent', authJwt, ctrl.createIntent);

export default router;
