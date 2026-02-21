import prisma from '../../db/prisma';

export class AdminRepository {
  findVendorByEmail(email: string) {
    return prisma.tenant.findUnique({ where: { email } });
  }

  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email }, include: { tenant: true } });
  }

  findUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true, firstName: true, lastName: true, email: true,
        phone: true, role: true, tenantId: true, createdAt: true,
        tenant: { select: { id: true, name: true, email: true, phone: true, street: true, city: true, state: true, zip: true, status: true } },
      },
    });
  }

  createVendorAndAdmin(vendorData: object, adminData: object) {
    return prisma.$transaction(async (tx) => {
      const vendor = await tx.tenant.create({ data: vendorData as any });
      const admin = await tx.user.create({ data: { ...(adminData as any), tenantId: vendor.id } });
      return { vendor, admin };
    });
  }
}
