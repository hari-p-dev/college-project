import prisma from '../../db/prisma';

export class StudentRepository {
  findVendorById(id: string) {
    return prisma.tenant.findUnique({ where: { id } });
  }

  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email }, include: { tenant: true, studentProfile: true } });
  }

  findUserById(id: string) {
    return prisma.user.findUnique({
      where: { id },
      select: {
        id: true, firstName: true, lastName: true, email: true,
        phone: true, role: true, tenantId: true, createdAt: true,
        tenant: { select: { id: true, name: true, email: true, phone: true, street: true, city: true, state: true } },
        studentProfile: {
          select: {
            id: true, dateOfBirth: true, address: true, city: true, state: true, zipCode: true,
            enrollments: { select: { id: true, status: true, enrolledAt: true, course: { select: { id: true, name: true, fee: true } } } },
          },
        },
      },
    });
  }

  createUserAndStudent(userData: object, studentData: object) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: userData as any });
      const student = await tx.student.create({ data: { ...(studentData as any), userId: user.id } });
      return { user, student };
    });
  }
}
