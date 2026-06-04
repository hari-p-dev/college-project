import prisma from '../../db/prisma';
import { hashPassword, generateTempPassword } from '../../shared/utils/crypto';
import { sendInstructorInvitation } from '../../shared/utils/mailer';
import logger from '../../shared/utils/logger';

export class InstructorApplicationService {
  async apply(data: {
    tenantId: string;
    email: string;
    firstName: string;
    lastName: string;
    phone?: string;
    address?: string;
    linkedinUrl?: string;
    experience: string;
    certifications?: string;
    resumeUrl?: string;
    courseTitle: string;
    courseDescription: string;
    courseCategory: string;
    courseDuration: string;
    courseFee: number;
  }) {
    const email = data.email.toLowerCase().trim();

    // Check tenant is active
    const tenant = await prisma.tenant.findUnique({ where: { id: data.tenantId }, select: { status: true, name: true } });
    if (!tenant || tenant.status !== 'ACTIVE') {
      throw Object.assign(new Error('This school is not accepting applications'), { status: 400 });
    }

    // Check email not already a user
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      throw Object.assign(new Error('This email is already registered. Please log in instead.'), { status: 409 });
    }

    // Check no pending application with same email for same tenant
    const existingApp = await prisma.instructorApplication.findFirst({
      where: { email, tenantId: data.tenantId, status: 'PENDING' }
    });
    if (existingApp) {
      throw Object.assign(new Error('You already have a pending application for this school.'), { status: 409 });
    }

    return prisma.instructorApplication.create({
      data: { ...data, email }
    });
  }

  async getApplications(tenantId: string, status?: string) {
    const where: any = { tenantId };
    if (status) where.status = status;
    return prisma.instructorApplication.findMany({
      where,
      orderBy: { createdAt: 'desc' }
    });
  }

  async getApplicationById(id: string) {
    const app = await prisma.instructorApplication.findUnique({ where: { id } });
    if (!app) throw Object.assign(new Error('Application not found'), { status: 404 });
    return app;
  }

  async approve(id: string, data: { branchId: string; departmentId: string }) {
    const app = await this.getApplicationById(id);
    if (app.status !== 'PENDING') {
      throw Object.assign(new Error('Application already processed'), { status: 400 });
    }

    const tempPassword = generateTempPassword(10);
    const hashedPassword = await hashPassword(tempPassword);

    // Create instructor user
    const user = await prisma.user.create({
      data: {
        email: app.email,
        firstName: app.firstName,
        lastName: app.lastName,
        phone: app.phone,
        password: hashedPassword,
        role: 'INSTRUCTOR',
        tenantId: app.tenantId,
        branchId: data.branchId,
        departmentId: data.departmentId,
        status: 'ACTIVE',
        isVerified: true,
        requiresPasswordReset: true,
      }
    });

    // Create branch assignment
    await prisma.instructorBranch.create({
      data: { userId: user.id, branchId: data.branchId, departmentId: data.departmentId, isPrimary: true }
    });

    // Create course draft from proposal
    await prisma.course.create({
      data: {
        tenantId: app.tenantId,
        name: app.courseTitle,
        content: app.courseDescription,
        category: app.courseCategory,
        subcategory: '',
        duration: app.courseDuration,
        fee: app.courseFee,
        branchId: data.branchId,
        departmentId: data.departmentId,
        createdBy: user.id,
        status: 'PENDING',
        categoryGroup: app.courseCategory,
        categoryLabel: app.courseTitle,
      }
    });

    // Mark application approved
    await prisma.instructorApplication.update({
      where: { id },
      data: { status: 'APPROVED', reviewedAt: new Date() }
    });

    // Send welcome email
    try {
      await sendInstructorInvitation(app.email, `${app.firstName} ${app.lastName}`, tempPassword);
    } catch (err) {
      logger.error('Failed to send instructor welcome email', err);
    }

    return { userId: user.id, email: user.email };
  }

  async reject(id: string, rejectionRemarks: string) {
    const app = await this.getApplicationById(id);
    if (app.status !== 'PENDING') {
      throw Object.assign(new Error('Application already processed'), { status: 400 });
    }

    await prisma.instructorApplication.update({
      where: { id },
      data: { status: 'REJECTED', rejectionRemarks, reviewedAt: new Date() }
    });

    return { success: true };
  }
}
