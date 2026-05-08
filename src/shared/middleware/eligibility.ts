import { Request, Response, NextFunction } from 'express';
import prisma from '../../db/prisma';
import { ROLES } from '../constants/index';

export const requireEligibility = async (req: Request, res: Response, next: NextFunction) => {
  const user = (req as any).user;
  if (!user) return res.status(401).json({ success: false, message: 'Unauthorized' });
  const { role } = user;
  const courseId = req.body.courseId || req.query.courseId;

  if (!courseId) return next();

  try {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: { eligibility: true }
    });

    if (!course) {
      return res.status(404).json({ success: false, message: 'Course not found' });
    }

    const { eligibility } = course;

    // Logic: Compare role with eligibility
    let isEligible = false;

    if (eligibility === 'ALL') {
      isEligible = true;
    } else if (eligibility === 'STUDENT_ONLY' && (role === ROLES.STUDENT || role === ROLES.GUEST_STUDENT)) {
      isEligible = true;
    } else if (eligibility === 'PARENT_ONLY' && role === ROLES.PARENT) {
      isEligible = true;
    } else if (eligibility === 'TEACHER_ONLY' && role === ROLES.TEACHER) {
      isEligible = true;
    }

    if (!isEligible) {
      return res.status(403).json({
        success: false,
        message: `You are not eligible to purchase this course. Restricted to: ${eligibility.replace('_ONLY', '').toLowerCase()}s.`
      });
    }

    next();
  } catch (error) {
    console.error('[ELIGIBILITY_CHECK_ERROR]', error);
    next(error);
  }
};
