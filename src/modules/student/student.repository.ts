import prisma from '../../db/prisma';

export class StudentRepository {
  findVendorById(id: string) {
    return prisma.tenant.findUnique({ where: { id } });
  }

  findUserByEmail(email: string) {
    return prisma.user.findUnique({ where: { email }, include: { tenant: true, studentProfile: true } });
  }

  findCourseById(id: string) {
    return prisma.course.findUnique({ where: { id } });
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

  createUserAndStudent(userData: object, studentData: object, enrollmentData?: object, paymentData?: object) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: userData as any });
      const student = await tx.student.create({ data: { ...(studentData as any), userId: user.id } });

      if (enrollmentData && paymentData) {
        const enrollment = await tx.enrollment.create({ data: { ...(enrollmentData as any), studentId: student.id } });
        await tx.payment.create({ data: { ...(paymentData as any), studentId: student.id } });
      }

      return { user, student };
    });
  }

  getStudentDashboardData(userId: string) {
    return prisma.student.findUnique({
      where: { userId },
      include: {
        user: { select: { id: true, firstName: true, lastName: true, email: true } },
        enrollments: {
          include: {
            course: {
              include: {
                tenant: { select: { id: true, name: true } },
                chapters: {
                  select: {
                    _count: { select: { lessons: true } }
                  }
                }
              }
            }
          }
        }
      }
    });
  }

  updateUser(id: string, data: any) {
    return prisma.user.update({ where: { id }, data });
  }
}
