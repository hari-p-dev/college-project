import { Router } from 'express';
import { EnrollmentsController } from './enrollments.controller';
import { authJwt } from '../../shared/middleware/authJwt';
import { requireEligibility } from '../../shared/middleware/eligibility';
import { validate } from '../../shared/middleware/validate';
import { z } from 'zod';

const router = Router();
const ctrl = new EnrollmentsController();

const enrollSchema = z.object({
    courseId: z.string().uuid(),
    isPayLater: z.boolean().optional(),
});

router.post('/', authJwt, validate(enrollSchema), requireEligibility, ctrl.enroll);
router.get('/my', authJwt, ctrl.getMyEnrollments);
router.patch('/:courseId/progress', authJwt, ctrl.updateProgress);
router.delete('/:courseId', authJwt, ctrl.cancelEnrollment);

export default router;
