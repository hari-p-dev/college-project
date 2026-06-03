import prisma from '../../db/prisma';
import { Prisma } from '@prisma/client';

export class BranchesRepository {
    async create(data: Prisma.BranchCreateInput) {
        return prisma.branch.create({ data });
    }

    async findAll(where: Prisma.BranchWhereInput) {
        return prisma.branch.findMany({ 
            where,
            include: {
                users: {
                    where: { role: 'BRANCH_ADMIN' },
                    select: { id: true, firstName: true, lastName: true }
                },
                _count: {
                    select: {
                        departments: true,
                        users: true,
                        courses: true
                    }
                }
            }
        });
    }

    async findById(id: string) {
        return prisma.branch.findUnique({ 
            where: { id },
            include: {
                departments: {
                    include: {
                        _count: {
                            select: { users: true }
                        }
                    }
                },
                users: {
                    where: { role: 'BRANCH_ADMIN' }
                },
                instructorAssignments: {
                    include: {
                        user: { select: { id: true, firstName: true, lastName: true, email: true, phone: true, status: true, createdAt: true } },
                        department: { select: { id: true, deptCode: true } }
                    }
                },
                _count: {
                    select: {
                        departments: true,
                        users: true,
                        courses: true,
                        students: true,
                        instructorAssignments: true
                    }
                }
            }
        });
    }

    async update(id: string, data: Prisma.BranchUpdateInput) {
        return prisma.branch.update({ where: { id }, data });
    }

    async delete(id: string) {
        return prisma.branch.delete({ where: { id } });
    }
}
