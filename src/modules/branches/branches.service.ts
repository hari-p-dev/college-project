import { BranchesRepository } from './branches.repository';
import { UserStatus, TenantStatus } from '@prisma/client';
import prisma from '../../db/prisma';
import { hashPassword, generateTempPassword } from '../../shared/utils/crypto';
import { ROLES } from '../../shared/constants/index';

const repo = new BranchesRepository();

export class BranchesService {
    async create(data: { 
        tenantId: string, 
        branchName: string, 
        managerName?: string, 
        address: string,
        phone?: string,
        email?: string,
        adminEmail: string,
        adminPassword?: string 
    }) {
        const { adminEmail: rawAdminEmail, adminPassword, tenantId, ...branchData } = data;
        const adminEmail = rawAdminEmail.toLowerCase().trim();

        // Check if admin email already exists
        const existingUser = await prisma.user.findUnique({ where: { email: adminEmail } });
        if (existingUser) {
            throw Object.assign(new Error('Email already in use by another admin or user'), { status: 400 }) as any;
        }

        // Hash password (generate random one if not provided)
        const hashedPassword = await hashPassword(adminPassword || generateTempPassword(12));

        // Transaction to create branch and its admin
        return prisma.$transaction(async (tx) => {
            const branch = await tx.branch.create({
                data: {
                    ...branchData,
                    tenant: { connect: { id: tenantId } },
                    status: TenantStatus.PENDING
                }
            });

            const managerFullName = branchData.managerName || branchData.branchName;
            const [adminFirstName, ...adminRestName] = managerFullName.trim().split(' ');
            const adminLastName = adminRestName.length > 0 ? adminRestName.join(' ') : '';

            await tx.user.create({
                data: {
                    email: adminEmail,
                    password: hashedPassword,
                    role: ROLES.BRANCH_ADMIN,
                    firstName: adminFirstName,
                    lastName: adminLastName,
                    tenant: { connect: { id: tenantId } },
                    branch: { connect: { id: branch.id } },
                    status: UserStatus.PENDING,
                    isVerified: false
                }
            });

            return branch;
        }, { timeout: 30000 });
    }

    async getAll(tenantId: string) {
        return repo.findAll({ tenantId });
    }

    async getById(id: string, tenantId: string) {
        const branch = await repo.findById(id);
        if (!branch || branch.tenantId !== tenantId) {
            throw Object.assign(new Error('Branch not found'), { status: 404 }) as any;
        }
        return branch;
    }

    async update(id: string, tenantId: string, data: any) {
        const { adminEmail: rawAdminEmail, managerName, ...restBranchData } = data;
        const adminEmail = rawAdminEmail?.toLowerCase().trim();
        await this.getById(id, tenantId);

        return prisma.$transaction(async (tx) => {
            // 1. Update branch details
            const branchData = managerName !== undefined ? { ...restBranchData, managerName } : restBranchData;
            const branch = await tx.branch.update({
                where: { id },
                data: branchData
            });

            // 2. Find current branch admin
            const currentAdmin = await tx.user.findFirst({
                where: { branchId: id, role: ROLES.BRANCH_ADMIN }
            });

            if (currentAdmin) {
                const updateData: any = {};

                // Update admin's name if managerName changed
                if (managerName && managerName.trim()) {
                    const [firstName, ...rest] = managerName.trim().split(' ');
                    updateData.firstName = firstName;
                    updateData.lastName = rest.length > 0 ? rest.join(' ') : '';
                }

                // Update admin's email if provided and different
                if (adminEmail && currentAdmin.email !== adminEmail) {
                    const existing = await tx.user.findUnique({ where: { email: adminEmail } });
                    if (existing) {
                        throw Object.assign(new Error('New admin email is already in use'), { status: 400 }) as any;
                    }
                    updateData.email = adminEmail;
                }

                if (Object.keys(updateData).length > 0) {
                    await tx.user.update({ where: { id: currentAdmin.id }, data: updateData });
                }
            }

            return branch;
        });
    }

    async delete(id: string, tenantId: string) {
        const branch = await this.getById(id, tenantId);
        if (branch._count.users > 0) {
            throw Object.assign(new Error('Cannot delete branch with assigned users'), { status: 400 });
        }
        if (branch._count.students > 0) {
            throw Object.assign(new Error('Cannot delete branch with assigned students'), { status: 400 });
        }
        if (branch._count.departments > 0) {
            throw Object.assign(new Error('Cannot delete branch with assigned departments'), { status: 400 });
        }
        return repo.delete(id);
    }
}
