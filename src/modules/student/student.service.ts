import { hashPassword, comparePassword, signToken, generateOtp } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, ERROR_MESSAGES } from '../../shared/constants';
import { StudentRepository } from './student.repository';
import { sendOtpEmail, sendAdminNotification } from '../../shared/utils/mailer';
import { CoursesService } from '../courses/courses.service';
import prisma from '../../db/prisma';
import { UserRole, EnrollmentStatus, Prisma } from '@prisma/client';

const repo = new StudentRepository();
const coursesService = new CoursesService();

export class StudentService {
  async register(body: {
    name: string; email: string; phone: string; password: string;
    vendorId?: string; courseId?: string; isPayLater?: boolean;
    middleName?: string; dateOfBirth?: string; gender?: string;
    address?: string; city?: string; state?: string; zipCode?: string;
    emergencyPhone?: string; medicalConditions?: string;
    howHeardAboutUs?: string; studentNotes?: string;
    role?: string;
  }) {
    const {
      name, email, phone, password, vendorId, courseId, isPayLater,
      middleName, dateOfBirth, gender, address, city, state, zipCode,
      emergencyPhone, medicalConditions, howHeardAboutUs, studentNotes
    } = body;

    let targetVendorId: string | undefined = undefined;
    let targetCourse: any = null;

    if (courseId) {
      targetCourse = await repo.findCourseById(courseId);
      if (!targetCourse) throw Object.assign(new Error('Course not found'), { status: 404 });
      targetVendorId = targetCourse.tenantId;

      const vendor = await repo.findVendorById(targetVendorId as string);
      if (!vendor || vendor.status !== VENDOR_STATUS.ACTIVE) {
        throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_ACCEPTING), { status: 403 });
      }
    } else if (vendorId) {
      // Direct vendor registration (less common with guest flow but supported)
      targetVendorId = vendorId;
      const vendor = await repo.findVendorById(targetVendorId as string);
      if (!vendor || vendor.status !== VENDOR_STATUS.ACTIVE) {
        throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_NOT_ACCEPTING), { status: 403 });
      }
    }

    if (await repo.findUserByEmail(email)) throw Object.assign(new Error(ERROR_MESSAGES.EMAIL_EXISTS), { status: 409 });
    
    // 2.5 Age Gate Enforcement for Course Registration (skip for parents)
    // Parent must be at least 18 years old
    if (body.role === 'PARENT' && dateOfBirth) {
      const birthDate = new Date(dateOfBirth);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) age--;
      if (age < 18) {
        throw Object.assign(new Error('Parent must be at least 18 years old'), { status: 400 });
      }
    }

    if (body.role !== 'PARENT' && targetCourse && targetCourse.minAge && dateOfBirth) {
      const birthDate = new Date(dateOfBirth);
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const m = today.getMonth() - birthDate.getMonth();
      if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }

      if (age < targetCourse.minAge) {
        throw Object.assign(
          new Error(`You must be at least ${targetCourse.minAge} years old to register for this course.`),
          { status: 403 }
        );
      }
    }

    const [firstName, ...rest] = name.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await hashPassword(password);

    const userRole = body.role === 'PARENT' ? ROLES.PARENT : ROLES.STUDENT;

    let enrollmentData;
    let paymentData;

    if (targetCourse) {
      // Build enrollment and payment
      enrollmentData = {
        tenant: { connect: { id: targetVendorId } },
        course: { connect: { id: targetCourse.id } },
        status: 'ACTIVE' as any,
        progress: 0,
        expirationDate: (() => {
          const days = targetCourse.durationDays || 90;
          return new Date(Date.now() + days * 86400000);
        })(),
      };

      paymentData = {
        tenant: { connect: { id: targetVendorId } },
        course: { connect: { id: targetCourse.id } },
        amount: targetCourse.fee,
        status: (isPayLater ? 'PENDING' : 'COMPLETED') as any,
        paymentMethod: isPayLater ? 'pay_later' : 'credit_card',
        paidAt: isPayLater ? null : new Date(),
      };
    }

    const verificationOtp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes

    const result = await repo.createUserAndStudent(
      { firstName, lastName, email, phone, password: hashedPassword, role: userRole as UserRole, tenant: targetVendorId ? { connect: { id: targetVendorId } } : undefined, verificationOtp, otpExpiresAt, isVerified: process.env.NODE_ENV === 'test' },
      {
        tenant: targetVendorId ? { connect: { id: targetVendorId } } : undefined,
        middleName,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(),
        gender: gender || '',
        address: address || '',
        city: city || '',
        state: state || '',
        zipCode: zipCode || '',
        emergencyPhone: emergencyPhone || phone,
        medicalConditions,
        howHeardAboutUs: howHeardAboutUs || 'Online',
        studentNotes
      },
      enrollmentData,
      paymentData
    );

    // Send emails asynchronously
    sendOtpEmail(email, verificationOtp, name).catch(err => console.error('Failed to send OTP email:', err));
    sendAdminNotification({
      type: userRole === ROLES.STUDENT ? 'Student' : 'Guest Student',
      name,
      email,
      phone,
      vendorName: targetVendorId ? (await repo.findVendorById(targetVendorId))?.name : undefined
    }).catch(err => console.error('Failed to send admin notification:', err));

    return result;
  }

  async verifyOtp(email: string, otp: string) {
    const user = await repo.findUserByEmail(email) as any;
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_NOT_FOUND), { status: 404 });
    if (user.isVerified) return { message: 'Email already verified' };
    if (user.verificationOtp !== otp) throw Object.assign(new Error('Invalid OTP'), { status: 400 });

    if (user.otpExpiresAt && user.otpExpiresAt < new Date()) {
      throw Object.assign(new Error('OTP has expired'), { status: 400 });
    }

    await repo.updateUser(user.id, { isVerified: true, verificationOtp: null, otpExpiresAt: null });
    return { message: 'Email verified successfully' };
  }

  async resendOtp(email: string) {
    const user = await repo.findUserByEmail(email) as any;
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_NOT_FOUND), { status: 404 });
    if (user.isVerified) return { message: 'Email already verified' };

    const newOtp = generateOtp();
    const otpExpiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes
    await repo.updateUser(user.id, { verificationOtp: newOtp, otpExpiresAt });

    sendOtpEmail(email, newOtp, `${user.firstName} ${user.lastName}`).catch(err => console.error('Failed to resend OTP email:', err));
    return { message: 'New OTP sent successfully' };
  }

  async login(email: string, password: string, requiredRole?: string) {
    const user = await repo.findUserByEmail(email);
    if (!user || (user.role as string !== ROLES.STUDENT && user.role as string !== ROLES.GUEST_STUDENT && user.role as string !== ROLES.PARENT)) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    // Enforce portal-specific login
    if (requiredRole === 'STUDENT' && user.role as string === ROLES.PARENT) {
      throw Object.assign(new Error('Please use the Parent Login page to sign in.'), { status: 403 });
    }
    if (requiredRole === 'PARENT' && user.role as string !== ROLES.PARENT) {
      throw Object.assign(new Error('Please use the Student Login page to sign in.'), { status: 403 });
    }

    const valid = await comparePassword(password, user.password);
    if (!valid) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    if (!user.isVerified) {
      throw Object.assign(new Error('Email not verified. Please verify your account first.'), { status: 403 });
    }
    if (!user.studentProfile) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 403 });

    const token = signToken({ userId: user.id, email: user.email, role: user.role, tenantId: user.tenantId });

    return {
      token,
      user: { id: user.id, name: `${user.firstName} ${user.lastName}`, email: user.email, role: user.role, tenantId: user.tenantId },
      student: { id: user.studentProfile.id },
      vendor: user.tenant,
    };
  }

  async getProfile(userId: string) {
    const user = await repo.findUserById(userId);
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_NOT_FOUND), { status: 404 });
    return user;
  }

  async getDashboard(userId: string) {
    const studentData = await repo.getStudentDashboardData(userId) as any;
    if (!studentData) {
      throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 404 });
    }

    // Fetch usageType for all enrollments via raw query (workaround until prisma generate succeeds)
    const enrollmentIds = studentData.enrollments.map((e: { id: string }) => e.id);
    let usageTypeMap: Map<string, string | null> = new Map();
    if (enrollmentIds.length > 0) {
      const usageRows: { id: string; usageType: string | null }[] = await prisma.$queryRawUnsafe(
        `SELECT id, "usageType" FROM enrollments WHERE id = ANY($1)`,
        enrollmentIds
      );
      usageTypeMap = new Map(usageRows.map((r) => [r.id, r.usageType]));
    }

    const initials = `${studentData.user.firstName[0]}${studentData.user.lastName[0]}`.toUpperCase();

    // Check if user is a parent and has linked children
    const linkedChildren = await prisma.parentStudent.findMany({
      where: { parentUserId: userId, verified: true }
    });
    const childUserIds = linkedChildren.map(l => l.studentUserId);
    const childStudents = childUserIds.length > 0
      ? await prisma.student.findMany({ where: { userId: { in: childUserIds } }, select: { id: true } })
      : [];
    const childStudentIds = childStudents.map(s => s.id);

    const formattedCourses = await Promise.all(studentData.enrollments.map(async (enrollment: any) => {
      const course = enrollment.course;
      const courseCompletions = await repo.getCompletions(studentData.id, course.id);

      const chapters = course.chapters || [];
      const totalLessons = chapters.reduce((acc: number, cap: any) => acc + (cap._count?.lessons || 0), 0);
      const completedCount = courseCompletions.length;
      const realProgress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      // Find the payment status for this course
      const payment = await prisma.payment.findFirst({
        where: {
          studentId: studentData.id,
          tenantId: enrollment.tenantId,
          OR: [
            { courseId: course.id },
            { amount: course.fee, courseId: null }
          ],
          status: 'COMPLETED'
        },
        orderBy: { createdAt: 'desc' }
      });

      // Check if this course was assigned to a child
      let assignedToChild = false;
      if (childStudentIds.length > 0) {
        const childEnrollment = await prisma.enrollment.findFirst({
          where: { studentId: { in: childStudentIds }, courseId: course.id, status: { in: ['ACTIVE', 'PENDING', 'COMPLETED'] as any } }
        });
        assignedToChild = !!childEnrollment;
      }

      // Check if this course was assigned BY a parent to this student
      const parentAssignedPayment = await prisma.payment.findFirst({
        where: { studentId: studentData.id, courseId: course.id, paymentMethod: 'PARENT_ASSIGNED' }
      });
      let parentAssigned = !!parentAssignedPayment;
      if (!parentAssigned) {
        // Also check if a parent linked to this student has the same course enrolled
        const parentLinks = await prisma.parentStudent.findMany({ where: { studentUserId: userId, verified: true } });
        if (parentLinks.length > 0) {
          const parentUserIds = parentLinks.map(l => l.parentUserId);
          const parentProfiles = await prisma.student.findMany({ where: { userId: { in: parentUserIds } }, select: { id: true } });
          if (parentProfiles.length > 0) {
            const parentEnrollment = await prisma.enrollment.findFirst({
              where: { studentId: { in: parentProfiles.map(p => p.id) }, courseId: course.id }
            });
            parentAssigned = !!parentEnrollment;
          }
        }
      }

      // Check if parent previously completed this course (for re-enrollment logic)
      let previouslyCompleted = false;
      if (enrollment.status !== 'COMPLETED') {
        const completedEnrollment = await prisma.enrollment.findFirst({
          where: { studentId: studentData.id, courseId: course.id, status: 'COMPLETED' as any }
        });
        previouslyCompleted = !!completedEnrollment;
      }

      return {
        id: course.id,
        enrollmentId: enrollment.id,
        name: course.name,
        thumbnail: course.thumbnail || `https://ui-avatars.com/api/?name=${encodeURIComponent(course.name)}&background=random`,
        progress: realProgress,
        totalLessons,
        completedLessons: completedCount,
        lastAccessed: enrollment.enrolledAt.toISOString(),
        instructor: course.tenant.name,
        duration: course.duration || 'Self-paced',
        categoryGroup: course.categoryGroup,
        isPaid: payment?.status === 'COMPLETED',
        role: payment?.status === 'COMPLETED' ? ROLES.STUDENT : ROLES.GUEST_STUDENT,
        expirationDate: enrollment.expirationDate.toISOString(),
        assignedToChild,
        parentAssigned,
        previouslyCompleted,
        usageType: usageTypeMap.get(enrollment.id) || null,
      };
    }));

    const activeCourses = formattedCourses.filter(c => c.progress < 100);
    const completedCourses = formattedCourses.filter(c => c.progress === 100);

    // Sort logic to find "continue learning" main card - highest progress, not completed
    const inProgress = activeCourses.length > 0
      ? activeCourses.sort((a, b) => b.progress - a.progress)[0]
      : null;

    const rosters = (studentData.user as any).tenant?.rosters?.map((roster: any) => ({
      id: roster.id,
      name: roster.name,
      courseName: roster.course.name,
      days: roster.days,
      time: `${roster.startTime} - ${roster.endTime}`,
      sections: roster.sections.map((s: any) => ({
        name: s.sectionName,
        instructor: s.instructor ? `${s.instructor.firstName} ${s.instructor.lastName}` : 'TBA'
      }))
    })) || [];

    return {
      student: {
        id: studentData.user.id,
        name: `${studentData.user.firstName} ${studentData.user.lastName}`,
        email: studentData.user.email,
        avatar: initials,
      },
      inProgress,
      courses: formattedCourses,
      rosters,
      stats: {
        totalCourses: formattedCourses.length,
        completedCourses: completedCourses.length,
        inProgressCourses: activeCourses.length,
        upcomingLessons: activeCourses.reduce((acc, c) => acc + (c.totalLessons - c.completedLessons), 0)
      }
    };
  }

  async completeLesson(userId: string, lessonId: string) {
    const user = await repo.findUserById(userId);
    if (!user || !user.studentProfile) {
      throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 404 });
    }

    const studentId = user.studentProfile.id;

    // 1. Find the course associated with this lesson
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      include: {
        chapter: {
          include: {
            course: true
          }
        }
      }
    });

    if (!lesson) throw Object.assign(new Error('Lesson not found'), { status: 404 });
    const course = lesson.chapter.course;

    // 2. Verify payment status using common service
    const isPaid = await coursesService.isCoursePaid(studentId, course.id);

    if (!isPaid) {
      throw Object.assign(new Error('Payment required to access and complete this lesson'), { status: 403 });
    }

    return repo.completeLesson(studentId, lessonId);
  }

  async submitMcq(userId: string, lessonId: string, data: { answers: Prisma.InputJsonValue }) {
    const user = await repo.findUserById(userId);
    if (!user || !user.studentProfile) {
      throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 404 });
    }
    const studentId = user.studentProfile.id;
    
    // Server-side grading logic
    const mcq = await prisma.mcq.findUnique({
      where: { lessonId },
      include: { 
        questions: true,
        lesson: { include: { chapter: true } }
      }
    });

    if (!mcq) {
      throw Object.assign(new Error("No MCQ assessment found for this lesson"), { status: 404 });
    }

    const courseId = mcq.lesson.chapter.courseId;

    // SECURE: Verify payment status first.
    const isPaid = await coursesService.isCoursePaid(studentId, courseId);
    if (!isPaid) {
      throw Object.assign(new Error("MCQ submission requires a completed payment. If you selected Pay Later, please complete your payment to unlock assessments."), { status: 403 });
    }

    const enrollment = await prisma.enrollment.findFirst({
      where: { 
        studentId, 
        courseId, 
        status: { in: [EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED] } 
      }
    });

    if (!enrollment) {
      throw Object.assign(new Error("You are not actively enrolled in this course"), { status: 403 });
    }

    // ── Retest lock: block re-submission without admin authorization (only for final proctored MCQ exam) ──────────
    const isFinalMcq = mcq.lesson.isProctoredExam;

    const existingSubmission = await prisma.mcqSubmission.findFirst({
      where: { studentId, lessonId },
      orderBy: { createdAt: 'desc' },
    });

    if (isFinalMcq && existingSubmission) {
      // Check if student has already passed this MCQ previously
      const hasPassedBefore = await prisma.mcqSubmission.findFirst({
        where: { studentId, lessonId, passed: true },
      });

      if (!hasPassedBefore) {
        // Student has already attempted this lesson — require an authorization to retry
        const authorization = await prisma.retestAuthorization.findUnique({
          where: { studentId_lessonId: { studentId, lessonId } },
        });

        if (!authorization || !authorization.authorized) {
          const verb = existingSubmission.passed ? 'passed' : 'attempted';
          throw Object.assign(
            new Error(`You have already ${verb} this assessment. Contact your branch admin to request a retake.`),
            { status: 403, code: 'RETEST_LOCKED', passed: existingSubmission.passed }
          );
        }

        // Consume the authorization (one-time use)
        await prisma.retestAuthorization.update({
          where: { studentId_lessonId: { studentId, lessonId } },
          data: { authorized: false },
        });
      }
    }
    // ─────────────────────────────────────────────────────────────────────────

    let score = 0;
    const total = mcq.questions.length;
    const answers = data.answers as Record<string, string | number>;
    mcq.questions.forEach((q) => {
      const studentAnswer = answers[q.id];
      if (studentAnswer !== undefined) {
        const correctOptionText = Array.isArray(q.options) ? q.options[q.correctAnswer] : undefined;
        if (typeof studentAnswer === 'string') {
          if (studentAnswer === correctOptionText) {
            score++;
          }
        } else if (typeof studentAnswer === 'number') {
          if (studentAnswer === q.correctAnswer) {
            score++;
          }
        }
      }
    });

    const passed = total > 0 ? (score / total) >= 0.7 : true;

    // Log the submission
    await repo.submitMcq(studentId, lessonId, score, total, passed, data.answers);

    let completedLesson = false;
    if (passed) {
      await repo.completeLesson(studentId, lessonId);
      completedLesson = true;
    }

    const correctAnswers: Record<string, string> = {};
    mcq.questions.forEach((q) => {
      correctAnswers[q.id] = Array.isArray(q.options) ? q.options[q.correctAnswer] : '';
    });

    return { score, total, passed, completedLesson, correctAnswers };
  }

  async checkEmailAvailability(email: string) {
    const user = await repo.findUserByEmail(email);
    if (user) {
      throw Object.assign(new Error(ERROR_MESSAGES.EMAIL_EXISTS), { status: 409 });
    }
    return { available: true };
  }

  async updateProfile(userId: string, data: any) {
    return repo.updateStudentProfile(userId, data);
  }

  async getCertificates(userId: string) {
    const user = await repo.findUserById(userId) as any;
    if (!user || !user.studentProfile) {
      throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 404 });
    }
    const studentId = user.studentProfile.id;
    const studentName = `${user.firstName} ${user.lastName}`;

    // Find all active/completed enrollments for this student
    // We fetch ALL lessons (with completions) and MCQ submissions in one query
    const enrollments = await prisma.enrollment.findMany({
      where: {
        studentId,
        status: { in: ['ACTIVE', 'COMPLETED'] as any[] },
      },
      include: {
        course: {
          include: {
            tenant: true,
            chapters: {
              include: {
                lessons: {
                  include: {
                    mcqSubmissions: { where: { studentId } },
                  },
                  orderBy: { order: 'asc' },
                },
              },
              orderBy: { order: 'asc' },
            },
          },
        },
      },
    });

    // Fetch lesson completions separately to avoid Prisma include type conflicts
    const completedLessonIds = new Set(
      (await prisma.lessonCompletion.findMany({
        where: { studentId },
        select: { lessonId: true },
      })).map((c) => c.lessonId)
    );

    const certificates = [];

    for (const enrollment of enrollments) {
      const course = (enrollment as any).course;

      // Collect all lessons across all chapters (in order)
      const allLessons: any[] = course.chapters.flatMap((ch: any) => ch.lessons);

      // Separate MCQ lessons from the rest
      const allMcqLessons = allLessons.filter((l: any) => l.type === 'MCQ');

      let issueDate: Date;
      let score: number | null = null;
      let total: number | null = null;

      if (allMcqLessons.length > 0) {
        // ── Path A: course HAS a final MCQ ───────────────────────────────────
        // The final MCQ is the last MCQ lesson; the student must have passed it.
        const finalMcqLesson = allMcqLessons[allMcqLessons.length - 1];
        const passedSubmission = (finalMcqLesson.mcqSubmissions as any[]).find(
          (s: any) => s.passed === true
        );
        if (!passedSubmission) continue; // Not yet passed the final exam

        issueDate = passedSubmission.createdAt;
        score = passedSubmission.score;
        total = passedSubmission.total;
      } else {
        // ── Path B: course has NO MCQ ─────────────────────────────────────────
        // Issue a certificate when all lessons are marked complete.
        if (allLessons.length === 0) continue; // Empty course — skip

        const allComplete = allLessons.every((l: any) => completedLessonIds.has(l.id));
        if (!allComplete) continue; // Not finished yet

        // Use enrollment completedAt if available, else now
        issueDate = enrollment.completedAt ?? new Date();
      }

      // Generate a deterministic certificate number
      const hash = Buffer.from(`${studentId}-${course.id}`).toString('base64').replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 8);
      const year = new Date(issueDate).getFullYear();
      const certNumber = `L2D-${year}-${hash}`;

      certificates.push({
        id: `${studentId}-${course.id}`,
        courseName: course.name,
        issueDate: new Date(issueDate).toISOString(),
        certificateNumber: certNumber,
        studentName,
        score,
        total,
        // Tenant branding
        companyName: course.tenant.name,
        logoUrl: course.tenant.logoUrl || null,
        signatureName: course.tenant.certificateSignatureName || course.tenant.name,
      });
    }

    return certificates;
  }
}
