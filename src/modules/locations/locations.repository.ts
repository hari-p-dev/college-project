import prisma from '../../db/prisma';

interface CreateLocationData {
  tenantId: string;
  name: string;
  address: string;
  city: string;
  state: string;
  zipCode: string;
  description?: string;
  branchId?: string;
}

interface UpdateLocationData {
  name?: string;
  address?: string;
  city?: string;
  state?: string;
  zipCode?: string;
  description?: string;
  isActive?: boolean;
}

export function findByTenant(tenantId: string, branchId?: string) {
  if (branchId) {
    // For branch admins: show locations for their branch + tenant-wide locations (no branch)
    return prisma.trainingLocation.findMany({
      where: {
        tenantId,
        isActive: true,
        OR: [
          { branchId },
          { branchId: null },
        ],
      },
      orderBy: { createdAt: 'desc' },
    });
  }
  // For vendors: show all locations for the tenant
  return prisma.trainingLocation.findMany({
    where: { tenantId, isActive: true },
    orderBy: { createdAt: 'desc' },
  });
}

export function findById(id: string) {
  return prisma.trainingLocation.findUnique({ where: { id } });
}

export function create(data: CreateLocationData) {
  return prisma.trainingLocation.create({ data });
}

export function update(id: string, data: UpdateLocationData) {
  return prisma.trainingLocation.update({ where: { id }, data });
}

export function softDelete(id: string) {
  return prisma.trainingLocation.update({ where: { id }, data: { isActive: false } });
}
