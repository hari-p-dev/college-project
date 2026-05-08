import { Prisma, TenantStatus, UserRole } from '@prisma/client';
import prisma from '../../db/prisma';

export class SuperAdminRepository {
  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email } });
  }

  findAllVendors(status?: string) {
    const where: Prisma.TenantWhereInput = status ? { status: status as TenantStatus } : {};
    return prisma.tenant.findMany({
      where,
      orderBy: { registeredAt: 'desc' },
      include: { branches: true, users: { where: { role: UserRole.VENDOR } } }
    });
  }

  countVendors(status: string) {
    return prisma.tenant.count({ where: { status: status as TenantStatus } });
  }

  getActiveVendorFees() {
    return prisma.tenant.findMany({ where: { status: TenantStatus.ACTIVE }, select: { subscriptionFee: true } });
  }

  findVendorById(id: string) {
    return prisma.tenant.findUnique({
      where: { id },
      include: { branches: true, users: { where: { role: UserRole.VENDOR } } }
    });
  }

  updateVendor(id: string, data: Prisma.TenantUpdateInput) {
    return prisma.tenant.update({ where: { id }, data });
  }

  findUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: { 
        id: true, 
        firstName: true, 
        lastName: true, 
        email: true, 
        phone: true, 
        role: true, 
        createdAt: true, 
        requiresPasswordReset: true 
      }
    });
  }

  updateUser(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({
      where: { id },
      data
    });
  }
}
