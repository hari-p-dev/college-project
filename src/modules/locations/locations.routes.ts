import { Router } from 'express';
import { LocationsController } from './locations.controller';
import { authJwt, requireRole, requireActiveSubscription } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { createLocationSchema, updateLocationSchema } from './locations.validation';

const router = Router();
const ctrl = new LocationsController();

router.get('/', authJwt, requireRole('VENDOR', 'BRANCH_ADMIN', 'INSTRUCTOR'), requireActiveSubscription, ctrl.getLocations);
router.post('/', authJwt, requireRole('VENDOR', 'BRANCH_ADMIN'), requireActiveSubscription, validate(createLocationSchema), ctrl.createLocation);
router.patch('/:id', authJwt, requireRole('VENDOR', 'BRANCH_ADMIN'), requireActiveSubscription, validate(updateLocationSchema), ctrl.updateLocation);
router.delete('/:id', authJwt, requireRole('VENDOR', 'BRANCH_ADMIN'), requireActiveSubscription, ctrl.deleteLocation);

export default router;
