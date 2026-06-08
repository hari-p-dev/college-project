import prisma from '../../db/prisma';
import { Prisma } from '@prisma/client';

export class DepartmentsRepository {
  async create(data: Prisma.DepartmentCreateInput) {
    return prisma.department.create({ data });
  }

  async findById(id: string) {
    return prisma.department.findUnique({
      where: { id },
      include: {
        branch: true,
        users: { select: { id: true, firstName: true, lastName: true, role: true } },
        _count: {
          select: {
            users: true,
            courses: true,
            instructorAssignments: true
          }
        }
      }
    });
  }

  async findAll(where: Prisma.DepartmentWhereInput) {
    return prisma.department.findMany({
      where,
      include: { branch: true, _count: { select: { instructorAssignments: true } } }
    });
  }

  async update(id: string, data: Prisma.DepartmentUpdateInput) {
    return prisma.department.update({ where: { id }, data });
  }

  async delete(id: string) {
    return prisma.department.delete({ where: { id } });
  }

  async findByCode(deptCode: string, tenantId: string) {
    return prisma.department.findFirst({ where: { deptCode, tenantId } });
  }
}
