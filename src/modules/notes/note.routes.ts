import { Router } from 'express';
import { NoteController } from './note.controller';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { validate } from '../../shared/middleware/validate';
import { z } from 'zod';
import { ROLES } from '../../shared/constants';

const router = Router();
const ctrl = new NoteController();

const saveNoteSchema = z.object({
    lessonId: z.string().uuid(),
    content: z.string(),
});

router.post('/', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), validate(saveNoteSchema), ctrl.saveNote);
router.get('/lesson/:lessonId', authJwt, requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), ctrl.getNote);

export default router;
