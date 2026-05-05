import prisma from '../../db/prisma';
import { ROLES } from '../../shared/constants';

export class SuperAdminRepository {
  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }

  findAllVendors(status?: string) {
    const where = status ? { status: status as any } : {};
    return prisma.tenant.findMany({
      where,
      orderBy: { registeredAt: 'desc' },
      include: { branches: true, users: { where: { role: ROLES.VENDOR as any } } }
    });
  }

  countVendors(status: string) {
    return prisma.tenant.count({ where: { status: status as any } });
  }

  getActiveVendorFees() {
    return prisma.tenant.findMany({ where: { status: 'ACTIVE' }, select: { subscriptionFee: true } });
  }

  findVendorById(id: string) {
    return prisma.tenant.findUnique({
      where: { id },
      include: { branches: true, users: { where: { role: ROLES.VENDOR as any } } }
    });
  }

  updateVendor(id: string, data: object) {
    return prisma.tenant.update({ where: { id }, data: data as any });
  }

  findUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: { id: true, firstName: true, lastName: true, email: true, phone: true, role: true, createdAt: true, requiresPasswordReset: true } as any
    });
  }

  updateUser(id: string, data: any) {
    return prisma.user.update({
      where: { id },
      data
    });
  }
}
