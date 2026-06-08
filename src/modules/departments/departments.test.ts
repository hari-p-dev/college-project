import { DepartmentsService } from './departments.service';
import testPrisma from '../../tests/testPrisma';
import { UserStatus, TenantStatus, UserRole } from '@prisma/client';

const service = new DepartmentsService();

describe('DepartmentsService - Delete Validation', () => {
  let tenantId: string;
  let branchId: string;
  let deptId: string;

  beforeAll(async () => {
    // 1. Create a tenant
    const tenant = await testPrisma.tenant.create({
      data: {
        name: 'Test Tenant Dept Deletion',
        email: 'test-dept-deletion@tenant.com',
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
        branchName: 'Test Branch Dept Deletion',
        address: '123 Test St',
        status: TenantStatus.ACTIVE,
      },
    });
    branchId = branch.id;

    // 3. Create a department under the branch
    const dept = await testPrisma.department.create({
      data: {
        branchId,
        tenantId,
        deptCode: 'DEP_DEL_1',
        managerName: 'Manager',
        location: 'Main Office',
      },
    });
    deptId = dept.id;
  });

  afterAll(async () => {
    // Clean up
    await testPrisma.instructorBranch.deleteMany({ where: { branchId } });
    await testPrisma.user.deleteMany({ where: { tenantId } });
    await testPrisma.course.deleteMany({ where: { tenantId } });
    await testPrisma.department.deleteMany({ where: { tenantId } });
    await testPrisma.branch.deleteMany({ where: { tenantId } });
    await testPrisma.tenant.deleteMany({ where: { id: tenantId } });
    await testPrisma.$disconnect();
  });

  it('should successfully delete a department with no assigned users, courses, or instructor assignments', async () => {
    const tempDept = await testPrisma.department.create({
      data: {
        branchId,
        tenantId,
        deptCode: 'DEP_TEMP_1',
        managerName: 'Temp Manager',
        location: 'Temp Office',
      },
    });

    await expect(service.delete(tempDept.id, tenantId)).resolves.toBeDefined();
    
    // Verify it is deleted
    const found = await testPrisma.department.findUnique({ where: { id: tempDept.id } });
    expect(found).toBeNull();
  });

  it('should throw an error if a department has assigned users', async () => {
    // Create a user in the department
    const user = await testPrisma.user.create({
      data: {
        email: 'dept-user@test.com',
        password: 'password123',
        role: UserRole.STUDENT,
        firstName: 'Dept',
        lastName: 'User',
        tenantId,
        branchId,
        departmentId: deptId,
        status: UserStatus.ACTIVE,
      },
    });

    await expect(service.delete(deptId, tenantId)).rejects.toThrow('Cannot delete department with assigned users');

    // Clean up user
    await testPrisma.user.delete({ where: { id: user.id } });
  });

  it('should throw an error if a department has assigned courses', async () => {
    // Create a course assigned to the department
    const course = await testPrisma.course.create({
      data: {
        tenantId,
        branchId,
        departmentId: deptId,
        name: 'Test Course Dept',
        content: 'Content',
        fee: 99.99,
        categoryGroup: 'Driving',
        categoryLabel: 'Class A',
        category: 'Class A',
        subcategory: 'Theory',
        duration: '10 hours',
      },
    });

    await expect(service.delete(deptId, tenantId)).rejects.toThrow('Cannot delete department with assigned courses');

    // Clean up course
    await testPrisma.course.delete({ where: { id: course.id } });
  });

  it('should throw an error if a department has instructor assignments', async () => {
    // Create instructor user
    const user = await testPrisma.user.create({
      data: {
        email: 'dept-instructor@test.com',
        password: 'password123',
        role: UserRole.INSTRUCTOR,
        firstName: 'Dept',
        lastName: 'Instructor',
        tenantId,
        status: UserStatus.ACTIVE,
      },
    });

    // Create instructor branch assignment with departmentId
    const assignment = await testPrisma.instructorBranch.create({
      data: {
        userId: user.id,
        branchId,
        departmentId: deptId,
        isPrimary: true,
      },
    });

    await expect(service.delete(deptId, tenantId)).rejects.toThrow('Cannot delete department with assigned instructors');

    // Clean up assignment & user
    await testPrisma.instructorBranch.delete({ where: { id: assignment.id } });
    await testPrisma.user.delete({ where: { id: user.id } });
  });
});
