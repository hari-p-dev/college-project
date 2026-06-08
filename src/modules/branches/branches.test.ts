import { BranchesService } from './branches.service';
import testPrisma from '../../tests/testPrisma';
import { UserStatus, TenantStatus, UserRole } from '@prisma/client';

const service = new BranchesService();

describe('BranchesService - Delete Validation', () => {
  let tenantId: string;
  let branchId: string;

  beforeAll(async () => {
    // 1. Create a tenant
    const tenant = await testPrisma.tenant.create({
      data: {
        name: 'Test Tenant Deletion',
        email: 'test-deletion@tenant.com',
        phone: '1234567890',
        street: '123 Test St',
        city: 'Test City',
        state: 'TS',
        zip: '12345',
        employees: '1-10',
        status: TenantStatus.ACTIVE,
      },
    });
    tenantId = tenant.id;

    // 2. Create a branch under that tenant
    const branch = await testPrisma.branch.create({
      data: {
        tenantId,
        branchName: 'Test Branch Deletion',
        address: '123 Test St',
        status: TenantStatus.ACTIVE,
      },
    });
    branchId = branch.id;
  });

  afterAll(async () => {
    // Clean up
    await testPrisma.user.deleteMany({ where: { tenantId } });
    await testPrisma.student.deleteMany({ where: { tenantId } });
    await testPrisma.department.deleteMany({ where: { tenantId } });
    await testPrisma.branch.deleteMany({ where: { tenantId } });
    await testPrisma.tenant.deleteMany({ where: { id: tenantId } });
    await testPrisma.$disconnect();
  });

  it('should successfully delete a branch with no assigned users, students, or departments', async () => {
    const tempBranch = await testPrisma.branch.create({
      data: {
        tenantId,
        branchName: 'Temp Branch',
        address: '456 Test St',
        status: TenantStatus.ACTIVE,
      },
    });

    await expect(service.delete(tempBranch.id, tenantId)).resolves.toBeDefined();
    
    // Verify it is deleted
    const found = await testPrisma.branch.findUnique({ where: { id: tempBranch.id } });
    expect(found).toBeNull();
  });

  it('should throw an error if a branch has assigned users', async () => {
    // Create a user in the branch
    const user = await testPrisma.user.create({
      data: {
        email: 'branch-user@test.com',
        password: 'password123',
        role: UserRole.STUDENT,
        firstName: 'Branch',
        lastName: 'User',
        tenantId,
        branchId,
        status: UserStatus.ACTIVE,
      },
    });

    await expect(service.delete(branchId, tenantId)).rejects.toThrow('Cannot delete branch with assigned users');

    // Clean up user
    await testPrisma.user.delete({ where: { id: user.id } });
  });

  it('should throw an error if a branch has assigned students', async () => {
    // Create student profile
    const user = await testPrisma.user.create({
      data: {
        email: 'branch-student@test.com',
        password: 'password123',
        role: UserRole.STUDENT,
        firstName: 'Branch',
        lastName: 'Student',
        tenantId,
        status: UserStatus.ACTIVE,
      },
    });

    const student = await testPrisma.student.create({
      data: {
        userId: user.id,
        tenantId,
        branchId,
        dateOfBirth: new Date('2000-01-01'),
        gender: 'M',
        address: '123 St',
        city: 'City',
        state: 'ST',
        zipCode: '12345',
        emergencyPhone: '123',
        howHeardAboutUs: 'Internet',
      },
    });

    await expect(service.delete(branchId, tenantId)).rejects.toThrow('Cannot delete branch with assigned students');

    // Clean up student
    await testPrisma.student.delete({ where: { id: student.id } });
    await testPrisma.user.delete({ where: { id: user.id } });
  });

  it('should throw an error if a branch has assigned departments', async () => {
    // Create a department under the branch
    const dept = await testPrisma.department.create({
      data: {
        branchId,
        tenantId,
        deptCode: 'TST_DEPT',
        managerName: 'Manager',
        location: 'Building A',
      },
    });

    await expect(service.delete(branchId, tenantId)).rejects.toThrow('Cannot delete branch with assigned departments');

    // Clean up department
    await testPrisma.department.delete({ where: { id: dept.id } });
  });
});
