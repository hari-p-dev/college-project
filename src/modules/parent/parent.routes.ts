import { Router } from 'express';
import { ParentService } from './parent.service';
import { authJwt, requireRole } from '../../shared/middleware/authJwt';
import { asyncHandler, success } from '../../shared/utils/response';
import { ROLES } from '../../shared/constants';
import prisma from '../../db/prisma';

const router = Router();
const service = new ParentService();

router.use(authJwt);

// Student endpoints (confirm link)
router.get('/pending-links', requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const links = await prisma.parentStudent.findMany({
    where: { studentUserId: userId, verified: false },
  });
  // Get parent names
  const parentIds = links.map(l => l.parentUserId);
  const parents = await prisma.user.findMany({
    where: { id: { in: parentIds } },
    select: { id: true, firstName: true, lastName: true, email: true }
  });
  const result = links.map(l => ({
    id: l.id,
    parent: parents.find(p => p.id === l.parentUserId),
    createdAt: l.createdAt,
  }));
  res.json(success(result, 'Pending links retrieved'));
}));

router.post('/children/confirm/:id', requireRole(ROLES.STUDENT, ROLES.GUEST_STUDENT, ROLES.PARENT), asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const result = await service.confirmLink(req.params.id as string, userId);
  res.json(success(result, 'Link confirmed'));
}));

router.use(requireRole(ROLES.PARENT));

// Verify student email - returns basic details for parent to confirm
router.post('/children/verify', asyncHandler(async (req, res) => {
  const { email } = req.body;
  if (!email) throw Object.assign(new Error('Student email is required'), { status: 400 });
  const user = await prisma.user.findFirst({
    where: { email: { equals: email.toLowerCase().trim(), mode: 'insensitive' }, role: { in: ['STUDENT', 'GUEST_STUDENT'] } },
    select: { firstName: true, lastName: true, studentProfile: { select: { dateOfBirth: true } } }
  });
  if (!user) throw Object.assign(new Error('No student found with this email'), { status: 404 });
  res.json(success({
    name: `${user.firstName} ${user.lastName}`,
    dateOfBirth: user.studentProfile?.dateOfBirth || null
  }, 'Student found'));
}));

// Link a child by student email
router.post('/children/link', asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const { email } = req.body;
  if (!email) throw Object.assign(new Error('Student email is required'), { status: 400 });
  const link = await service.linkChild(userId, email);
  res.status(201).json(success(link, 'Link request sent'));
}));

// Get linked children
router.get('/children', asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const children = await service.getChildren(userId);
  res.json(success(children, 'Children retrieved'));
}));

// Assign course to child from parent's own enrollment
router.post('/assign-to-child', asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const { enrollmentId, studentUserId } = req.body;
  if (!enrollmentId || !studentUserId) throw Object.assign(new Error('enrollmentId and studentUserId are required'), { status: 400 });
  const enrollment = await service.assignFromEnrollment(userId, enrollmentId, studentUserId);
  res.status(201).json(success(enrollment, 'Course assigned to child successfully'));
}));

// Assign course to child
router.post('/assign-course', asyncHandler(async (req, res) => {
  const { userId, tenantId } = req.user!;
  const { studentUserId, courseId } = req.body;
  if (!studentUserId || !courseId) throw Object.assign(new Error('studentUserId and courseId are required'), { status: 400 });
  const enrollment = await service.assignCourse(userId, studentUserId, courseId, tenantId || '');
  res.status(201).json(success(enrollment, 'Course assigned successfully'));
}));

// Start course for self-learning
router.post('/start-course', asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const { enrollmentId } = req.body;
  if (!enrollmentId) throw Object.assign(new Error('enrollmentId is required'), { status: 400 });
  const result = await service.startCourse(userId, enrollmentId);
  res.json(success(result, 'Course started for self-learning'));
}));

// Get child progress
router.get('/children/:studentUserId/progress', asyncHandler(async (req, res) => {
  const { userId } = req.user!;
  const progress = await service.getChildProgress(userId, req.params.studentUserId as string);
  res.json(success(progress, 'Progress retrieved'));
}));

export default router;
