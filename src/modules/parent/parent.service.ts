import prisma from '../../db/prisma';
import { sendParentLinkRequestEmail, sendChildLinkedConfirmationEmail } from '../../shared/utils/mailer';
import logger from '../../shared/utils/logger';

export class ParentService {
  async linkChild(parentUserId: string, studentEmail: string) {
    const student = await prisma.user.findFirst({
      where: { email: studentEmail.toLowerCase().trim(), role: { in: ['STUDENT', 'GUEST_STUDENT'] } },
      select: { id: true, firstName: true, lastName: true, email: true }
    });
    if (!student) throw Object.assign(new Error('Student not found with this email'), { status: 404 });

    const existing = await prisma.parentStudent.findUnique({
      where: { parentUserId_studentUserId: { parentUserId, studentUserId: student.id } }
    });
    if (existing) throw Object.assign(new Error('Child already linked'), { status: 409 });

    const parent = await prisma.user.findUnique({ where: { id: parentUserId }, select: { firstName: true, lastName: true } });
    const parentName = parent ? `${parent.firstName} ${parent.lastName}` : 'A parent';

    const result = await prisma.parentStudent.create({
      data: { parentUserId, studentUserId: student.id }
    });

    // Send email to student about the link request
    sendParentLinkRequestEmail(student.email!, `${student.firstName} ${student.lastName}`, parentName)
      .catch(err => logger.error(`Failed to send parent link request email: ${err.message}`));

    return result;
  }

  async confirmLink(linkId: string, studentUserId: string) {
    const link = await prisma.parentStudent.findUnique({ where: { id: linkId } });
    if (!link) throw Object.assign(new Error('Link not found'), { status: 404 });
    if (link.studentUserId !== studentUserId) throw Object.assign(new Error('Unauthorized'), { status: 403 });

    const result = await prisma.parentStudent.update({ where: { id: linkId }, data: { verified: true } });

    // Send confirmation email to parent
    const parentUser = await prisma.user.findUnique({ where: { id: link.parentUserId }, select: { email: true, firstName: true, lastName: true } });
    const studentUser = await prisma.user.findUnique({ where: { id: studentUserId }, select: { firstName: true, lastName: true } });
    if (parentUser && studentUser) {
      const parentName = `${parentUser.firstName} ${parentUser.lastName}`;
      const studentName = `${studentUser.firstName} ${studentUser.lastName}`;
      sendChildLinkedConfirmationEmail(parentUser.email, parentName, studentName)
        .catch(err => logger.error(`Failed to send child linked confirmation email: ${err.message}`));
    }

    return result;
  }

  async getChildren(parentUserId: string) {
    const links = await prisma.parentStudent.findMany({
      where: { parentUserId, verified: true },
    });
    if (links.length === 0) return [];

    const studentIds = links.map(l => l.studentUserId);
    const students = await prisma.user.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, firstName: true, lastName: true, email: true }
    });

    const studentProfiles = await prisma.student.findMany({
      where: { userId: { in: studentIds } },
      select: { id: true, userId: true }
    });

    // Get parent-assigned courseIds (via PARENT_ASSIGNED payments)
    const profileIds = studentProfiles.map(p => p.id);
    const parentPayments = await prisma.payment.findMany({
      where: { studentId: { in: profileIds }, paymentMethod: 'PARENT_ASSIGNED' },
      select: { studentId: true, courseId: true }
    });

    // Get courseIds from parent's own enrollments (assignFromEnrollment)
    const parentStudent = await prisma.student.findUnique({ where: { userId: parentUserId } });
    let parentEnrollmentCourseIds: string[] = [];
    if (parentStudent) {
      const parentEnrollments = await prisma.enrollment.findMany({
        where: { studentId: parentStudent.id },
        select: { courseId: true }
      });
      parentEnrollmentCourseIds = parentEnrollments.map(e => e.courseId);
    }

    // Count only parent-assigned enrollments per child
    const countsMap: Record<string, number> = {};
    for (const profile of studentProfiles) {
      const paymentCourseIds = parentPayments
        .filter(p => p.studentId === profile.id && p.courseId)
        .map(p => p.courseId as string);
      const assignedCourseIds = [...new Set([...paymentCourseIds, ...parentEnrollmentCourseIds])];
      if (assignedCourseIds.length === 0) { countsMap[profile.userId] = 0; continue; }
      const count = await prisma.enrollment.count({
        where: { studentId: profile.id, courseId: { in: assignedCourseIds } }
      });
      countsMap[profile.userId] = count;
    }

    return students.map(s => {
      const profile = studentProfiles.find(p => p.userId === s.id);
      return { ...s, studentProfileId: profile?.id, enrolledCourses: countsMap[s.id] || 0 };
    });
  }

  async getPendingLinks(studentUserId: string) {
    return prisma.parentStudent.findMany({
      where: { studentUserId, verified: false },
    });
  }

  async assignFromEnrollment(parentUserId: string, enrollmentId: string, studentUserId: string) {
    // Verify parent owns this enrollment
    const parentStudent = await prisma.student.findUnique({ where: { userId: parentUserId } });
    if (!parentStudent) throw Object.assign(new Error('Parent student profile not found'), { status: 404 });

    const enrollment = await prisma.enrollment.findFirst({
      where: { id: enrollmentId, studentId: parentStudent.id },
      include: { course: true }
    });
    if (!enrollment) throw Object.assign(new Error('Enrollment not found'), { status: 404 });

    // Block if parent already started this course for self-learning
    if ((enrollment as any).usageType === 'SELF') {
      throw Object.assign(new Error('This course has been started for self-learning. Cannot assign to child.'), { status: 400 });
    }

    // Verify link
    const link = await prisma.parentStudent.findUnique({
      where: { parentUserId_studentUserId: { parentUserId, studentUserId } }
    });
    if (!link || !link.verified) throw Object.assign(new Error('Child not linked or not verified'), { status: 403 });

    // Get child's student profile
    const childStudent = await prisma.student.findUnique({ where: { userId: studentUserId } });
    if (!childStudent) throw Object.assign(new Error('Child student profile not found'), { status: 404 });

    // Check not already enrolled (including completed)
    const existing = await prisma.enrollment.findFirst({
      where: { studentId: childStudent.id, courseId: enrollment.courseId, status: { in: ['ACTIVE', 'PENDING', 'COMPLETED'] } }
    });
    if (existing) throw Object.assign(new Error('Child is already enrolled in this course'), { status: 409 });

    // Check if course was already assigned to any other child
    const allChildLinks = await prisma.parentStudent.findMany({ where: { parentUserId, verified: true } });
    const childUserIds = allChildLinks.map(l => l.studentUserId);
    const otherChildProfiles = await prisma.student.findMany({ where: { userId: { in: childUserIds } } });
    const otherChildIds = otherChildProfiles.map(p => p.id);
    const assignedElsewhere = await prisma.enrollment.findFirst({
      where: { studentId: { in: otherChildIds }, courseId: enrollment.courseId, status: { in: ['ACTIVE', 'PENDING', 'COMPLETED'] } }
    });
    if (assignedElsewhere) throw Object.assign(new Error('This course has already been assigned to a child'), { status: 409 });

    // Create enrollment for child
    const childEnrollment = await prisma.enrollment.create({
      data: {
        tenantId: enrollment.tenantId,
        studentId: childStudent.id,
        courseId: enrollment.courseId,
        status: 'ACTIVE',
        expirationDate: enrollment.expirationDate,
      }
    });

    // Mark parent's enrollment as ASSIGNED
    await prisma.$executeRawUnsafe(
      `UPDATE enrollments SET "usageType" = 'ASSIGNED' WHERE id = $1`,
      enrollmentId
    );

    return childEnrollment;
  }

  async assignCourse(parentUserId: string, studentUserId: string, courseId: string, _tenantId: string) {
    // Verify link
    const link = await prisma.parentStudent.findUnique({
      where: { parentUserId_studentUserId: { parentUserId, studentUserId } }
    });
    if (!link || !link.verified) throw Object.assign(new Error('Child not linked or not verified'), { status: 403 });

    // Get student profile
    const student = await prisma.student.findUnique({ where: { userId: studentUserId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

    // Check not already enrolled (including completed)
    const existing = await prisma.enrollment.findFirst({
      where: { studentId: student.id, courseId, status: { in: ['ACTIVE', 'PENDING', 'COMPLETED'] } }
    });
    if (existing) throw Object.assign(new Error('Child is already enrolled in this course'), { status: 409 });

    // Check if course was already assigned to any other child
    const allLinks = await prisma.parentStudent.findMany({ where: { parentUserId, verified: true } });
    const childUserIds = allLinks.map(l => l.studentUserId);
    const childProfiles = await prisma.student.findMany({ where: { userId: { in: childUserIds } } });
    const childIds = childProfiles.map(p => p.id);
    const assignedElsewhere = await prisma.enrollment.findFirst({
      where: { studentId: { in: childIds }, courseId, status: { in: ['ACTIVE', 'PENDING', 'COMPLETED'] } }
    });
    if (assignedElsewhere) throw Object.assign(new Error('This course has already been assigned to a child'), { status: 409 });

    // Get course for fee and duration
    const course = await prisma.course.findUnique({ where: { id: courseId } });
    if (!course) throw Object.assign(new Error('Course not found'), { status: 404 });

    // Create enrollment
    const days = course.durationDays || 90;
    const enrollment = await prisma.enrollment.create({
      data: {
        tenantId: course.tenantId,
        studentId: student.id,
        courseId,
        status: 'ACTIVE',
        expirationDate: new Date(Date.now() + days * 86400000),
      }
    });

    // Create payment record
    await prisma.payment.create({
      data: {
        tenantId: course.tenantId,
        studentId: student.id,
        courseId,
        amount: course.fee,
        status: 'COMPLETED',
        paymentMethod: 'PARENT_ASSIGNED',
        paidAt: new Date(),
      }
    });

    return enrollment;
  }

  async getChildProgress(parentUserId: string, studentUserId: string) {
    // Verify link
    const link = await prisma.parentStudent.findUnique({
      where: { parentUserId_studentUserId: { parentUserId, studentUserId } }
    });
    if (!link || !link.verified) throw Object.assign(new Error('Unauthorized'), { status: 403 });

    const student = await prisma.student.findUnique({ where: { userId: studentUserId } });
    if (!student) return [];

    // Get courseIds assigned by this parent (via PARENT_ASSIGNED payment)
    const parentPayments = await prisma.payment.findMany({
      where: { studentId: student.id, paymentMethod: 'PARENT_ASSIGNED' },
      select: { courseId: true }
    });
    const paymentCourseIds = parentPayments.map(p => p.courseId).filter(Boolean) as string[];

    // Get courseIds assigned via parent's own enrollment (assignFromEnrollment)
    const parentStudent = await prisma.student.findUnique({ where: { userId: parentUserId } });
    let parentEnrollmentCourseIds: string[] = [];
    if (parentStudent) {
      const parentEnrollments = await prisma.enrollment.findMany({
        where: { studentId: parentStudent.id },
        select: { courseId: true }
      });
      parentEnrollmentCourseIds = parentEnrollments.map(e => e.courseId);
    }

    const parentAssignedCourseIds = [...new Set([...paymentCourseIds, ...parentEnrollmentCourseIds])];
    if (parentAssignedCourseIds.length === 0) return [];

    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: student.id, courseId: { in: parentAssignedCourseIds } },
      include: {
        course: { select: { id: true, name: true, category: true, thumbnail: true } },
      },
      orderBy: { enrolledAt: 'desc' }
    });

    return enrollments.map(e => ({
      id: e.id,
      course: e.course,
      status: e.status,
      progress: e.progress,
      enrolledAt: e.enrolledAt,
      completedAt: e.completedAt,
      expirationDate: e.expirationDate,
    }));
  }

  async startCourse(parentUserId: string, enrollmentId: string) {
    // Get parent's student profile
    const parentStudent = await prisma.student.findUnique({ where: { userId: parentUserId } });
    if (!parentStudent) throw Object.assign(new Error('Parent student profile not found'), { status: 404 });

    // Verify enrollment belongs to parent
    const enrollment = await prisma.enrollment.findFirst({
      where: { id: enrollmentId, studentId: parentStudent.id }
    });
    if (!enrollment) throw Object.assign(new Error('Enrollment not found'), { status: 404 });

    // Check if already assigned to child
    if ((enrollment as any).usageType === 'ASSIGNED') {
      throw Object.assign(new Error('This course has already been assigned to a child. Cannot start for self.'), { status: 400 });
    }

    // Set usageType to SELF
    await prisma.$executeRawUnsafe(
      `UPDATE enrollments SET "usageType" = 'SELF' WHERE id = $1`,
      enrollmentId
    );

    return { success: true, enrollmentId, usageType: 'SELF' };
  }
}
