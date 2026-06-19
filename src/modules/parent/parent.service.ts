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

    // Get enrollment counts per student
    const enrollments = await prisma.enrollment.groupBy({
      by: ['studentId'],
      where: { student: { userId: { in: studentIds } }, status: 'ACTIVE' },
      _count: true
    });

    const studentProfiles = await prisma.student.findMany({
      where: { userId: { in: studentIds } },
      select: { id: true, userId: true }
    });

    return students.map(s => {
      const profile = studentProfiles.find(p => p.userId === s.id);
      const enrollCount = enrollments.find(e => e.studentId === profile?.id)?._count || 0;
      return { ...s, studentProfileId: profile?.id, enrolledCourses: enrollCount };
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
    return prisma.enrollment.create({
      data: {
        tenantId: enrollment.tenantId,
        studentId: childStudent.id,
        courseId: enrollment.courseId,
        status: 'ACTIVE',
        expirationDate: enrollment.expirationDate,
      }
    });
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

    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: student.id },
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
}
