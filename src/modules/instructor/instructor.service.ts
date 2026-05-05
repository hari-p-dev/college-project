import prisma from '../../db/prisma';
import { UserStatus } from '@prisma/client';
import { comparePassword, hashPassword, signToken, generateTempPassword } from '../../shared/utils/crypto';
import { ROLES, ERROR_MESSAGES } from '../../shared/constants/index';
import { sendInstructorInvitation } from '../../shared/utils/mailer';

export class InstructorService {
  async getStats(instructorId: string, tenantId: string) {
    const [courseCount, pendingCourses, approvedCourses] = await Promise.all([
      prisma.course.count({ where: { createdBy: instructorId, tenantId } } as any),
      prisma.course.count({ where: { createdBy: instructorId, tenantId, status: 'PENDING' } } as any),
      prisma.course.count({ where: { createdBy: instructorId, tenantId, status: 'APPROVED' } } as any),
    ]);

    // Get enrollment count for courses created by this instructor
    const courses = await prisma.course.findMany({
      where: { createdBy: instructorId, tenantId },
      select: { id: true }
    });
    const courseIds = courses.map(c => c.id);
    
    const enrollmentCount = await prisma.enrollment.count({
      where: { courseId: { in: courseIds } }
    });

    return {
      courseCount,
      pendingCourses,
      approvedCourses,
      enrollmentCount
    };
  }

  async getMyDepartmentStaff(departmentId: string) {
    if (!departmentId) return [];
    return prisma.user.findMany({
      where: { departmentId },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: true,
        status: true,
      } as any
    });
  }

  async createInstructor(data: { email: string, name?: string, firstName?: string, lastName?: string, branchId: string, departmentId: string, tenantId: string, password?: string }) {
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({ where: { email: data.email } });
    if (existingUser) {
        throw Object.assign(new Error(ERROR_MESSAGES.EMAIL_EXISTS), { status: 400 }) as any;
    }

    let fName = data.firstName || '';
    let lName = data.lastName || '';

    if (data.name && !fName) {
        const parts = data.name.trim().split(' ');
        fName = parts[0];
        lName = parts.slice(1).join(' ') || 'Instructor';
    }

    const tempPassword = data.password || generateTempPassword(10);
    const hashedPassword = await hashPassword(tempPassword);
    
    const instructor = await prisma.user.create({
      data: {
        email: data.email,
        firstName: fName,
        lastName: lName,
        password: hashedPassword,
        role: ROLES.INSTRUCTOR,
        branchId: data.branchId,
        departmentId: data.departmentId,
        tenantId: data.tenantId,
        status: UserStatus.ACTIVE,
        isVerified: true
      }
    });

    // Send invitation email
    try {
      await sendInstructorInvitation(data.email, `${fName} ${lName}`, tempPassword);
    } catch (err) {
      console.error('Failed to send instructor invitation email', err);
    }

    return instructor;
  }

  async login(data: { email: string, password: string }) {
    // Find instructor by email directly
    const user = await prisma.user.findFirst({
        where: { 
            email: data.email, 
            role: ROLES.INSTRUCTOR
        }
    });
    
    if (!user) throw Object.assign(new Error('Instructor account not found'), { status: 401 }) as any;
    
    const valid = await comparePassword(data.password, user.password);
    if (!valid) throw Object.assign(new Error('Invalid password'), { status: 401 }) as any;
    
    const token = signToken({ 
        userId: user.id, 
        email: user.email, 
        role: user.role, 
        tenantId: user.tenantId,
        branchId: user.branchId,
        departmentId: user.departmentId
    });
    
    return {
        token,
        user: { 
            id: user.id, 
            name: `${user.firstName} ${user.lastName}`, 
            email: user.email, 
            role: user.role, 
            tenantId: user.tenantId,
            branchId: user.branchId,
            departmentId: user.departmentId
        }
    };
  }
}
