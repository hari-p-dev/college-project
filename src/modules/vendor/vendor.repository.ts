import prisma from '../../db/prisma';

export class VendorRepository {
  findVendorByEmail(email: string) {
    return prisma.tenant.findUnique({ where: { email } });
  }

  findUserByEmail(email: string) {
    return prisma.user.findUnique({ 
      where: { email }, 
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
          phone: true, role: true, tenantId: true, createdAt: true,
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
        } as any,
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

  createVendor(vendorData: object, userData: object) {
    return prisma.$transaction(async (tx) => {
      const vendor = await tx.tenant.create({ data: vendorData as any });
      const user = await tx.user.create({ data: { ...(userData as any), tenantId: vendor.id } });
      return { vendor, user };
    });
  }

  async getDashboardData(tenantId: string, branchId?: string) {
    const filter: any = { tenantId };
    if (branchId) filter.branchId = branchId;

    const [studentsCount, coursesCount, rostersCount, totalRevenue] = await Promise.all([
      prisma.student.count({ where: filter }),
      prisma.course.count({ where: filter }),
      prisma.roster.count({ where: filter }),
      prisma.payment.aggregate({
        where: { 
          student: { 
            tenantId,
            ...(branchId ? { branchId } : {})
          }
        },
        _sum: { amount: true }
      })
    ]);

    const recentRosters = await prisma.roster.findMany({
      where: filter,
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
        activeCourses: coursesCount,
        totalRosters: rostersCount,
        totalRevenue: totalRevenue._sum.amount || 0
      },
      recentRosters
    };
  }

  async findInstructorsByTenant(tenantId: string, branchId?: string) {
    return prisma.user.findMany({
      where: {
        tenantId,
        role: 'INSTRUCTOR',
        ...(branchId ? { branchId } : {})
      },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        branch: {
          select: { id: true, branchName: true }
        },
        department: {
          select: { id: true, deptCode: true }
        }
      }
    });
  }

  updateUser(id: string, data: any) {
    const { firstName, lastName, phone } = data;
    const updateData: any = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (phone !== undefined) updateData.phone = phone;

    return prisma.user.update({
      where: { id },
      data: updateData,
    });
  }

  async updateTenant(id: string, data: any) {
    try {
      const {
        name, phone, employees, state, street, city, zip,
        description, facebookUrl, instagramUrl, operatingHours,
        websiteUrl, whatsappNumber
      } = data;

      const updateData: any = {};
      if (name !== undefined) updateData.name = name;
      if (phone !== undefined) updateData.phone = phone;
      if (employees !== undefined) updateData.employees = employees;
      if (state !== undefined) updateData.state = state;
      if (street !== undefined) updateData.street = street;
      if (city !== undefined) updateData.city = city;
      if (zip !== undefined) updateData.zip = zip;
      if (description !== undefined) updateData.description = description;
      if (facebookUrl !== undefined) updateData.facebookUrl = facebookUrl;
      if (instagramUrl !== undefined) updateData.instagramUrl = instagramUrl;
      if (operatingHours !== undefined) updateData.operatingHours = operatingHours;
      if (websiteUrl !== undefined) updateData.websiteUrl = websiteUrl;
      if (whatsappNumber !== undefined) updateData.whatsappNumber = whatsappNumber;

      return await prisma.tenant.update({
        where: { id },
        data: updateData,
      });
    } catch {
      throw Object.assign(new Error('Failed to update tenant profile'), { status: 500 });
    }
  }
}
