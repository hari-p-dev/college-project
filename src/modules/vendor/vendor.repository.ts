import { Prisma, UserRole } from '@prisma/client';
import prisma from '../../db/prisma';

export class VendorRepository {
  findVendorByEmail(email: string) {
    return prisma.tenant.findUnique({ where: { email } });
  }

  findUserByEmail(email: string) {
    return prisma.user.findFirst({ 
      where: { email: { equals: email, mode: 'insensitive' } }, 
      include: { 
        tenant: true,
        branch: true
      } 
    });
  }

  async findUserById(id: string) {
    try {
      const user = await prisma.user.findUnique({
        where: { id },
        select: {
          id: true, firstName: true, lastName: true, email: true,
          phone: true, role: true, tenantId: true, branchId: true, createdAt: true,
          requiresPasswordReset: true,
          tenant: { 
            select: { 
              id: true, name: true, email: true, phone: true, street: true, city: true, 
              state: true, zip: true, status: true, employees: true,
              description: true, operatingHours: true, websiteUrl: true,
              facebookUrl: true, instagramUrl: true, whatsappNumber: true,
              branches: true
            } 
          },
        },
      });
      if (!user) {
        throw Object.assign(new Error('User not found'), { status: 404 });
      }
      return user;
    } catch (error: any) {
      if (error.status) throw error;
      throw Object.assign(new Error('Failed to fetch user profile'), { status: 500 });
    }
  }

  createVendor(vendorData: Prisma.TenantCreateInput, userData: Prisma.UserCreateInput) {
    return prisma.$transaction(async (tx) => {
      const vendor = await tx.tenant.create({ data: vendorData });
      const user = await tx.user.create({ data: { ...userData, tenant: { connect: { id: vendor.id } } } });
      return { vendor, user };
    });
  }

  async getDashboardData(tenantId: string, branchId?: string, createdBy?: string) {
    const filter: Prisma.StudentWhereInput & Prisma.CourseWhereInput & Prisma.RosterWhereInput = { tenantId };
    if (branchId) filter.branchId = branchId;

    const [studentsCount, activeCourses, pendingApprovals, totalBranches, totalRevenue] = await Promise.all([
      prisma.student.count({ where: filter }),
      // Use createdBy for branch admin (matches Courses page which filters by creator)
      prisma.course.count({ where: {
        tenantId,
        isActive: true,
        status: 'APPROVED',
        ...(createdBy ? { createdBy } : branchId ? { branchId } : {})
      } }),
      prisma.course.count({ where: {
        tenantId,
        isActive: true,
        status: 'PENDING',
        ...(createdBy ? { createdBy } : branchId ? { branchId } : {})
      } }),
      prisma.branch.count({ where: { tenantId, status: 'ACTIVE' } }),
      (async () => {
        // Use Sales service to get consistent revenue figure
        const { SalesService } = await import('../sales/sales.service');
        const salesService = new SalesService();
        const { totalRevenue } = await salesService.getSalesData(tenantId, branchId);
        return totalRevenue;
      })()
    ]);

    const recentRosters = await prisma.roster.findMany({
      where: filter as Prisma.RosterWhereInput,
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: {
        course: { select: { name: true } },
        sections: { include: { instructor: { select: { firstName: true, lastName: true } } } }
      }
    });

    return {
      stats: {
        totalStudents: studentsCount,
        activeCourses,
        pendingApprovals,
        totalBranches,
        totalRevenue: totalRevenue
      },
      recentRosters
    };
  }

  async findInstructorsByTenant(tenantId: string, branchId?: string) {
    if (branchId) {
      // Query join table + fallback to users.branchId for backward compatibility
      const [assignments, legacyUsers] = await Promise.all([
        prisma.instructorBranch.findMany({
          where: { branchId },
          include: {
            user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, tenantId: true, status: true } },
            branch: { select: { id: true, branchName: true } },
            department: { select: { id: true, deptCode: true } }
          }
        }),
        prisma.user.findMany({
          where: { tenantId, role: UserRole.INSTRUCTOR, branchId },
          select: {
            id: true, firstName: true, lastName: true, email: true, phone: true, status: true,
            branch: { select: { id: true, branchName: true } },
            department: { select: { id: true, deptCode: true } }
          }
        })
      ]);

      const joinTableIds = new Set(assignments.map(a => a.user.id));
      const fromJoinTable = assignments.map(a => ({
        id: a.user.id, firstName: a.user.firstName, lastName: a.user.lastName,
        email: a.user.email, phone: a.user.phone, status: a.user.status,
        branchId: a.branchId, departmentId: a.departmentId,
        branch: a.branch, department: a.department
      }));
      // Add legacy users not yet in join table
      const fromLegacy = legacyUsers.filter(u => !joinTableIds.has(u.id));
      return [...fromJoinTable, ...fromLegacy];
    }

    return prisma.user.findMany({
      where: { tenantId, role: UserRole.INSTRUCTOR },
      select: {
        id: true, firstName: true, lastName: true, email: true, phone: true, status: true,
        branchId: true, departmentId: true,
        branch: { select: { id: true, branchName: true } },
        department: { select: { id: true, deptCode: true } }
      }
    });
  }

  updateUser(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({
      where: { id },
      data,
    });
  }

  async updateTenant(id: string, data: Prisma.TenantUpdateInput) {
    try {
      return await prisma.tenant.update({
        where: { id },
        data,
      });
    } catch {
      throw Object.assign(new Error('Failed to update tenant profile'), { status: 500 });
    }
  }
}
