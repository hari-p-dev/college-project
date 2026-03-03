import { Router } from 'express';
import { AuthController } from './auth.controller';

const router = Router();
const ctrl = new AuthController();

// Shared auth routes can be added here
// Current role-specific auth is in:
// - superadmin/superadmin.routes.ts
// - vendor/vendor.routes.ts
// - student/student.routes.ts

export default router;
