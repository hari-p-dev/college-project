import prisma from '../../db/prisma';
import { UserStatus, CourseStatus, UserRole } from '@prisma/client';
import { comparePassword, hashPassword, signToken, generateTempPassword } from '../../shared/utils/crypto';
import { sendInstructorInvitation } from '../../shared/utils/mailer';
import logger from '../../shared/utils/logger';

export class InstructorService {
  async getStats(instructorId: string, tenantId: string, branchId?: string) {
    const where: any = { createdBy: instructorId, isActive: true };
    if (tenantId) where.tenantId = tenantId;
    if (branchId) where.branchId = branchId;
    const [courseCount, pendingCourses, approvedCourses] = await Promise.all([
      prisma.course.count({ where }),
      prisma.course.count({ where: { ...where, status: CourseStatus.PENDING } }),
      prisma.course.count({ where: { ...where, status: CourseStatus.APPROVED, isActive: true } }),
    ]);

    const courses = await prisma.course.findMany({
      where,
      select: { id: true }
    });
    const courseIds = courses.map(c => c.id);
    
    const enrollmentCount = await prisma.enrollment.count({
      where: { courseId: { in: courseIds } }
    });

    return { courseCount, pendingCourses, approvedCourses, enrollmentCount };
  }

  async getMyStudents(instructorId: string, branchId?: string) {
    const where: any = { createdBy: instructorId, status: CourseStatus.APPROVED, isActive: true };
    if (branchId) where.branchId = branchId;
    const courses = await prisma.course.findMany({ where, select: { id: true, name: true } });
    if (courses.length === 0) return [];

    const courseIds = courses.map(c => c.id);
    const enrollments = await prisma.enrollment.findMany({
      where: { courseId: { in: courseIds }, status: 'ACTIVE' },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true, email: true, role: true } } } },
        course: { select: { name: true } },
      },
      orderBy: { enrolledAt: 'desc' },
      take: 20,
    });

    return enrollments.map(e => ({
      id: e.id,
      studentName: `${e.student.user.firstName} ${e.student.user.lastName}`,
      email: e.student.user.email,
      role: e.student.user.role,
      courseName: e.course.name,
      progress: e.progress,
      enrolledAt: e.enrolledAt,
    }));
  }

  async getMyDepartmentStaff(departmentId: string) {
    if (!departmentId) return [];
    return prisma.user.findMany({
      where: { departmentId },
      select: { id: true, firstName: true, lastName: true, email: true, role: true, status: true }
    });
  }

  async createInstructor(data: {
    email: string; name?: string; firstName?: string; lastName?: string;
    branchId: string; departmentId: string; tenantId: string;
    password?: string; createdBy?: string; phone?: string;
  }) {
    const email = data.email.toLowerCase().trim();

    let fName = data.firstName || '';
    let lName = data.lastName || '';
    if (data.name && !fName) {
      const parts = data.name.trim().split(' ');
      fName = parts[0];
      lName = parts.slice(1).join(' ') || 'Instructor';
    }

    // Check if email already exists across all users
    const existingUser = await prisma.user.findUnique({ where: { email } });

    if (existingUser) {
      // If it's an instructor in the same tenant, allow multi-branch assignment
      if (existingUser.role === UserRole.INSTRUCTOR && existingUser.tenantId === data.tenantId) {
        const existingAssignment = await prisma.instructorBranch.findUnique({
          where: { userId_branchId: { userId: existingUser.id, branchId: data.branchId } }
        });
        if (existingAssignment) {
          throw Object.assign(new Error('Instructor is already assigned to this branch'), { status: 409 });
        }
        await prisma.instructorBranch.create({
          data: { userId: existingUser.id, branchId: data.branchId, departmentId: data.departmentId }
        });
        return existingUser;
      }
      // Otherwise, block creation — email is taken
      throw Object.assign(new Error('This email address is already registered. Please use a different email.'), { status: 409 });
    }

    // Create new instructor
    const tempPassword = data.password || generateTempPassword(10);
    const hashedPassword = await hashPassword(tempPassword);

    const instructor = await prisma.user.create({
      data: {
        email,
        firstName: fName,
        lastName: lName,
        phone: data.phone || null,
        password: hashedPassword,
        role: UserRole.INSTRUCTOR,
        tenantId: data.tenantId,
        branchId: data.branchId,
        departmentId: data.departmentId,
        status: UserStatus.ACTIVE,
        isVerified: true,
        createdBy: data.createdBy
      }
    });

    // Create join table entry (primary branch)
    await prisma.instructorBranch.create({
      data: { userId: instructor.id, branchId: data.branchId, departmentId: data.departmentId, isPrimary: true }
    });

    // Send invitation email
    try {
      await sendInstructorInvitation(email, `${fName} ${lName}`, tempPassword);
    } catch (err) {
      logger.error('Failed to send instructor invitation email', err);
    }

    return instructor;
  }

  async login(data: { email: string; password: string; branchId?: string }) {
    const normalizedEmail = data.email.toLowerCase().trim();
    
    const user = await prisma.user.findFirst({
      where: { email: { equals: normalizedEmail, mode: 'insensitive' }, role: UserRole.INSTRUCTOR }
    });

    if (!user) {
      const anyUser = await prisma.user.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } }
      });
      if (anyUser) {
        throw Object.assign(new Error(`This email is registered as ${anyUser.role}, not as an Instructor`), { status: 401 });
      }
      throw Object.assign(new Error('Instructor account not found'), { status: 401 });
    }
    if (user.status === UserStatus.INACTIVE || user.status === UserStatus.SUSPENDED) {
      throw Object.assign(new Error('Your account has been deactivated. Contact your administrator.'), { status: 403 });
    }

    // Check if school is active
    let tenantId = user.tenantId;
    if (!tenantId && user.branchId) {
      const branch = await prisma.branch.findUnique({ where: { id: user.branchId }, select: { tenantId: true } });
      tenantId = branch?.tenantId || null;
    }
    if (tenantId) {
      const tenant = await prisma.tenant.findUnique({ where: { id: tenantId }, select: { status: true } });
      if (!tenant || tenant.status !== 'ACTIVE') {
        throw Object.assign(new Error('Your vendor subscription is Deactivated. Please contact the Super Admin.'), { status: 403 });
      }
    }

    const valid = await comparePassword(data.password, user.password);
    if (!valid) throw Object.assign(new Error('Invalid password'), { status: 401 });

    // Get all branch assignments
    let branches = await prisma.instructorBranch.findMany({
      where: { userId: user.id },
      include: { branch: { select: { id: true, branchName: true, status: true } }, department: { select: { id: true, deptCode: true } } }
    });

    // Auto-migrate: ensure user.branchId has a join table entry
    if (user.branchId) {
      const hasBranchEntry = branches.some(b => b.branchId === user.branchId);
      if (!hasBranchEntry) {
        await prisma.instructorBranch.create({
          data: { userId: user.id, branchId: user.branchId, departmentId: user.departmentId, isPrimary: branches.length === 0 }
        });
        branches = await prisma.instructorBranch.findMany({
          where: { userId: user.id },
          include: { branch: { select: { id: true, branchName: true, status: true } }, department: { select: { id: true, deptCode: true } } }
        });
      }
    }

    // Filter out deactivated branches
    const activeBranches = branches.filter(b => (b.branch as any).status === 'ACTIVE');
    if (activeBranches.length === 0) {
      throw Object.assign(new Error('Your branch is deactivated by Super Admin'), { status: 403 });
    }

    const branchList = activeBranches.map(b => ({
      branchId: b.branchId,
      branchName: b.branch.branchName,
      departmentId: b.departmentId,
      deptCode: b.department?.deptCode || null,
      isPrimary: b.isPrimary
    }));

    // Multi-branch: if no branchId provided and multiple branches, ask user to pick
    if (activeBranches.length > 1 && !data.branchId) {
      return { requiresBranchSelection: true, branches: branchList };
    }

    // Determine which branch to use
    let selectedBranch = activeBranches.find(b => b.isPrimary) || activeBranches[0];
    if (data.branchId) {
      const found = activeBranches.find(b => b.branchId === data.branchId);
      if (!found) throw Object.assign(new Error('You are not assigned to this branch or it is deactivated'), { status: 403 });
      selectedBranch = found;
    }

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      branchId: selectedBranch?.branchId || user.branchId,
      departmentId: selectedBranch?.departmentId || user.departmentId
    });

    return {
      token,
      user: {
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        role: user.role,
        tenantId: user.tenantId,
        branchId: selectedBranch?.branchId || user.branchId,
        departmentId: selectedBranch?.departmentId || user.departmentId,
        requiresPasswordReset: user.requiresPasswordReset
      },
      branches: branchList
    };
  }

  async updateInstructor(id: string, data: { firstName?: string; lastName?: string; email?: string; phone?: string; branchId?: string; departmentId?: string }) {
    const { branchId, departmentId, ...userData } = data;

    if (userData.email) {
      const email = userData.email.toLowerCase().trim();
      const existing = await prisma.user.findFirst({ where: { email, id: { not: id } } });
      if (existing) {
        throw Object.assign(new Error('This email address is already registered. Please use a different email.'), { status: 409 });
      }
      userData.email = email;
    }

    const updated = await prisma.user.update({ where: { id }, data: { ...userData, departmentId } });

    // Update departmentId in the join table for the specified branch
    if (departmentId && branchId) {
      await prisma.instructorBranch.updateMany({
        where: { userId: id, branchId },
        data: { departmentId }
      });
    }
    return updated;
  }

  async getInstructorsByBranch(branchId: string) {
    const assignments = await prisma.instructorBranch.findMany({
      where: { branchId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, status: true } },
        department: { select: { id: true, deptCode: true } }
      }
    });
    return assignments.map(a => ({
      ...a.user,
      departmentId: a.departmentId,
      deptCode: a.department?.deptCode || null,
      isPrimary: a.isPrimary,
      assignedAt: a.assignedAt
    }));
  }

  async getBranchStaffForCourse(branchId: string) {
    // Get instructors from join table
    const assignments = await prisma.instructorBranch.findMany({
      where: { branchId },
      include: { user: { select: { id: true, firstName: true, lastName: true, role: true, status: true } } }
    });
    // Also get instructors from legacy users.branchId (not yet in join table)
    const legacyInstructors = await prisma.user.findMany({
      where: { branchId, role: UserRole.INSTRUCTOR, status: UserStatus.ACTIVE },
      select: { id: true, firstName: true, lastName: true, role: true, status: true }
    });
    // Get branch admin(s)
    const branchAdmins = await prisma.user.findMany({
      where: { branchId, role: UserRole.BRANCH_ADMIN, status: UserStatus.ACTIVE },
      select: { id: true, firstName: true, lastName: true, role: true, status: true }
    });

    const joinTableIds = new Set(assignments.map(a => a.user.id));
    const staff = [
      ...branchAdmins.map(u => ({ id: u.id, name: `${u.firstName} ${u.lastName}`, role: u.role })),
      ...assignments
        .filter(a => a.user.status === UserStatus.ACTIVE)
        .map(a => ({ id: a.user.id, name: `${a.user.firstName} ${a.user.lastName}`, role: a.user.role })),
      ...legacyInstructors
        .filter(u => !joinTableIds.has(u.id))
        .map(u => ({ id: u.id, name: `${u.firstName} ${u.lastName}`, role: u.role }))
    ];
    return staff;
  }

  async getMyRosters(userId: string, branchId?: string) {
    const where: any = { status: 'ACTIVE', sections: { some: { instructorId: userId } } };
    if (branchId) where.branchId = branchId;
    const rosters = await prisma.roster.findMany({
      where,
      include: {
        course: { select: { id: true, name: true, category: true } },
        schedules: true,
        sections: {
          include: { instructor: { select: { id: true, firstName: true, lastName: true } } },
        },
        branch: { select: { id: true, branchName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const dayMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

    const getLastScheduledDate = (roster: typeof rosters[0]): Date | null => {
      if (!roster.endDate) return null;
      const scheduledDays = roster.schedules.flatMap(s => s.days.map(d => dayMap[d])).filter(d => d !== undefined);
      if (scheduledDays.length === 0) return roster.endDate;
      // Walk backwards from endDate to find the last scheduled day
      const end = new Date(roster.endDate);
      for (let i = 0; i < 7; i++) {
        const checkDate = new Date(end);
        checkDate.setDate(end.getDate() - i);
        if (scheduledDays.includes(checkDate.getDay())) return checkDate;
      }
      return roster.endDate;
    };

    return rosters.map(r => {
      const lastDay = getLastScheduledDate(r);
      return {
        ...r,
        isExpired: lastDay ? lastDay < now : false,
        isUpcoming: r.startDate ? r.startDate > now : false,
      };
    }).sort((a, b) => {
      if (a.isExpired !== b.isExpired) return a.isExpired ? 1 : -1;
      if (a.isUpcoming !== b.isUpcoming) return a.isUpcoming ? 1 : -1;
      return 0;
    });
  }

  async removeFromBranch(userId: string, branchId: string) {
    return prisma.instructorBranch.delete({
      where: { userId_branchId: { userId, branchId } }
    });
  }

  async resetPassword(userId: string, newPassword: string) {
    const hashed = await hashPassword(newPassword);
    return prisma.user.update({
      where: { id: userId },
      data: { password: hashed, requiresPasswordReset: false }
    });
  }

  async switchBranch(userId: string, branchId: string) {
    // Verify the instructor is assigned to this branch
    const assignment = await prisma.instructorBranch.findUnique({
      where: { userId_branchId: { userId, branchId } },
      include: { branch: { select: { id: true, branchName: true } } }
    });
    if (!assignment) throw Object.assign(new Error('You are not assigned to this branch'), { status: 403 });

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw Object.assign(new Error('User not found'), { status: 404 });

    const token = signToken({
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      branchId: assignment.branchId,
      departmentId: assignment.departmentId
    });

    return { token, branchId: assignment.branchId, branchName: assignment.branch.branchName };
  }
}
