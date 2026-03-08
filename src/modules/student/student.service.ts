import { hashPassword, comparePassword, signToken } from '../../shared/utils/crypto';
import { ROLES, VENDOR_STATUS, ERROR_MESSAGES } from '../../shared/constants';
import { StudentRepository } from './student.repository';
import { sendOtpEmail, sendAdminNotification } from '../../shared/utils/mailer';

const repo = new StudentRepository();

export class StudentService {
  async register(body: {
    name: string; email: string; phone: string; password: string;
    vendorId?: string; courseId?: string; isPayLater?: boolean;
    middleName?: string; dateOfBirth?: string; gender?: string;
    address?: string; city?: string; state?: string; zipCode?: string;
    emergencyPhone?: string; medicalConditions?: string;
    howHeardAboutUs?: string; studentNotes?: string;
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

    const [firstName, ...rest] = name.trim().split(' ');
    const lastName = rest.join(' ') || firstName;
    const hashedPassword = await hashPassword(password);

    const userRole = (targetVendorId && targetCourse) ? ROLES.STUDENT : ROLES.GUEST_STUDENT as any;

    let enrollmentData;
    let paymentData;

    if (targetCourse) {
      // Build enrollment and payment
      enrollmentData = {
        tenantId: targetVendorId,
        courseId: targetCourse.id,
        status: 'ACTIVE',
        progress: 0,
        expirationDate: new Date(new Date().setFullYear(new Date().getFullYear() + 1)),
      };

      paymentData = {
        tenantId: targetVendorId,
        amount: targetCourse.fee,
        status: isPayLater ? 'PENDING' : 'COMPLETED',
        paymentMethod: isPayLater ? 'pay_later' : 'credit_card',
        paidAt: isPayLater ? null : new Date(),
      };
    }

    const verificationOtp = Math.floor(100000 + Math.random() * 900000).toString();

    const result = await repo.createUserAndStudent(
      { firstName, lastName, email, phone, password: hashedPassword, role: userRole, tenantId: targetVendorId || null, verificationOtp, isVerified: process.env.NODE_ENV === 'test' },
      {
        tenantId: targetVendorId || null,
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

    await repo.updateUser(user.id, { isVerified: true, verificationOtp: null });
    return { message: 'Email verified successfully' };
  }

  async resendOtp(email: string) {
    const user = await repo.findUserByEmail(email) as any;
    if (!user) throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_NOT_FOUND), { status: 404 });
    if (user.isVerified) return { message: 'Email already verified' };

    const newOtp = Math.floor(100000 + Math.random() * 900000).toString();
    await repo.updateUser(user.id, { verificationOtp: newOtp });

    sendOtpEmail(email, newOtp, `${user.firstName} ${user.lastName}`).catch(err => console.error('Failed to resend OTP email:', err));
    return { message: 'New OTP sent successfully' };
  }

  async login(email: string, password: string) {
    const user = await repo.findUserByEmail(email);
    if (!user || (user.role as string !== ROLES.STUDENT && user.role as string !== ROLES.GUEST_STUDENT)) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    const valid = await comparePassword(password, user.password);
    if (!valid) throw Object.assign(new Error(ERROR_MESSAGES.INVALID_CREDENTIALS), { status: 401 });

    if (!user.isVerified) {
      throw Object.assign(new Error('Email not verified. Please verify your account first.'), { status: 403 });
    }

    if (user.role as string !== ROLES.GUEST_STUDENT) {
      if (user.tenant?.status !== VENDOR_STATUS.ACTIVE) throw Object.assign(new Error(ERROR_MESSAGES.VENDOR_UNAVAILABLE), { status: 403 });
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
    const studentData = await repo.getStudentDashboardData(userId);
    if (!studentData) {
      throw Object.assign(new Error(ERROR_MESSAGES.STUDENT_PROFILE_NOT_FOUND), { status: 404 });
    }

    const initials = `${studentData.user.firstName[0]}${studentData.user.lastName[0]}`.toUpperCase();

    const formattedCourses = studentData.enrollments.map(enrollment => {
      const course = enrollment.course;
      const totalLessons = course.chapters.reduce((acc: number, cap: any) => acc + cap._count.lessons, 0);

      return {
        id: course.id,
        name: course.name,
        thumbnail: course.thumbnail || `https://ui-avatars.com/api/?name=${encodeURIComponent(course.name)}&background=random`,
        progress: enrollment.progress,
        totalLessons,
        completedLessons: Math.floor((enrollment.progress / 100) * totalLessons), // Approximated for now unless detailed tracking is active
        lastAccessed: enrollment.enrolledAt.toISOString(), // Ideally track this per session, falling back to enrolled date
        instructor: course.tenant.name, // The tenant is the school/instructor
        duration: 'Self-paced', // Make dynamic if added to schema
        categoryGroup: course.categoryGroup
      };
    });

    const activeCourses = formattedCourses.filter(c => c.progress < 100);
    const completedCourses = formattedCourses.filter(c => c.progress === 100);

    // Sort logic to find "continue learning" main card - highest progress, not completed
    const inProgress = activeCourses.length > 0
      ? activeCourses.sort((a, b) => b.progress - a.progress)[0]
      : null;

    return {
      student: {
        id: studentData.user.id,
        name: `${studentData.user.firstName} ${studentData.user.lastName}`,
        email: studentData.user.email,
        avatar: initials,
      },
      inProgress,
      courses: formattedCourses,
      stats: {
        totalCourses: formattedCourses.length,
        completedCourses: completedCourses.length,
        inProgressCourses: activeCourses.length,
        upcomingLessons: activeCourses.reduce((acc, c) => acc + (c.totalLessons - c.completedLessons), 0)
      }
    };
  }

  async checkEmailAvailability(email: string) {
    const user = await repo.findUserByEmail(email);
    if (user) {
      throw Object.assign(new Error(ERROR_MESSAGES.EMAIL_EXISTS), { status: 409 });
    }
    return { available: true };
  }
}
