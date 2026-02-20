import prisma from '../../db/prisma';

export class SuperAdminRepository {
  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }

  findAllSchools(status?: string) {
    const where = status ? { status: status as any } : {};
    return prisma.tenant.findMany({ where, orderBy: { registeredAt: 'desc' } });
  }

  countSchools(status: string) {
    return prisma.tenant.count({ where: { status: status as any } });
  }

  getActiveSchoolFees() {
    return prisma.tenant.findMany({ where: { status: 'ACTIVE' }, select: { subscriptionFee: true } });
  }

  updateSchool(id: string, data: any) {
    return prisma.tenant.update({ where: { id }, data });
  }
}
