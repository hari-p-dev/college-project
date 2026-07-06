import { Prisma } from '@prisma/client';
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
        tenant: { 
          select: { 
            id: true, name: true, email: true, phone: true, street: true,
            description: true, operatingHours: true, websiteUrl: true,
            facebookUrl: true, instagramUrl: true, whatsappNumber: true
          } 
        },
        studentProfile: {
          select: {
            id: true, middleName: true, dateOfBirth: true, gender: true, address: true, city: true, state: true, zipCode: true,
            emergencyPhone: true, medicalConditions: true, howHeardAboutUs: true, studentNotes: true,
            enrollments: { select: { id: true, status: true, enrolledAt: true, course: { select: { id: true, name: true, fee: true } } } },
          },
        },
      },
    });
  }

  createUserAndStudent(userData: Prisma.UserCreateInput, studentData: Prisma.StudentCreateWithoutUserInput, enrollmentData?: Prisma.EnrollmentCreateWithoutStudentInput, paymentData?: Prisma.PaymentCreateWithoutStudentInput) {
    return prisma.$transaction(async (tx) => {
      const user = await tx.user.create({ data: userData });
      const student = await tx.student.create({ 
        data: { 
          ...studentData, 
          user: { connect: { id: user.id } } 
        } 
      });

      if (enrollmentData && paymentData) {
        await tx.enrollment.create({ 
          data: { 
            ...enrollmentData, 
            student: { connect: { id: student.id } }
          } 
        });
        await tx.payment.create({ 
          data: { 
            ...paymentData, 
            student: { connect: { id: student.id } }
          } 
        });
      }

      return { user, student };
    }, { timeout: 15000 });
  }

  async getStudentDashboardData(userId: string) {
    try {
      const student = await prisma.student.findUnique({
        where: { userId },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              tenant: {
                include: {
                  rosters: {
                    where: { status: 'COMPLETED' as any },
                    include: {
                      course: { select: { name: true } },
                      sections: {
                        include: {
                          instructor: { select: { firstName: true, lastName: true } }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          enrollments: {
            where: { status: { in: ['ACTIVE', 'COMPLETED'] } },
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
      if (!student) {
        throw Object.assign(new Error('Student profile not found'), { status: 404 });
      }
      return student;
    } catch (error: any) {
      if (error.status) throw error;
      throw Object.assign(new Error('Failed to fetch student dashboard data'), { status: 500 });
    }
  }

  async completeLesson(studentId: string, lessonId: string) {
    try {
      return await prisma.lessonCompletion.upsert({
        where: {
          studentId_lessonId: { studentId, lessonId }
        },
        create: { studentId, lessonId },
        update: {} // No change needed if already exists
      });
    } catch {
      throw Object.assign(new Error('Failed to mark lesson as complete'), { status: 500 });
    }
  }

  async submitMcq(studentId: string, lessonId: string, score: number, total: number, passed: boolean, answers: Prisma.InputJsonValue) {
    try {
      return await prisma.mcqSubmission.create({
        data: {
          studentId,
          lessonId,
          score,
          total,
          passed,
          answers
        }
      });
    } catch {
      throw Object.assign(new Error('Failed to submit MCQ assessment'), { status: 500 });
    }
  }

  getCompletions(studentId: string, courseId: string) {
    return prisma.lessonCompletion.findMany({
      where: {
        studentId,
        lesson: {
          chapter: { courseId }
        }
      },
      include: {
        lesson: true
      }
    });
  }

  updateUser(id: string, data: Prisma.UserUpdateInput) {
    return prisma.user.update({ where: { id }, data });
  }

  updateStudentProfile(userId: string, data: any) {
    const { firstName, lastName, phone, middleName: topMiddleName, studentProfile } = data;
    return prisma.$transaction(async (tx) => {
      const updatedUser = await tx.user.update({
        where: { id: userId },
        // Explicitly list allowed user fields — prevents mass assignment
        data: { firstName, lastName, phone },
      });

      let updatedProfile = null;
      if (studentProfile) {
        // Explicitly list allowed student profile fields — prevents mass assignment
        const { middleName, dateOfBirth, address, city, state, zipCode, gender, emergencyPhone,
                medicalConditions, howHeardAboutUs, studentNotes } = studentProfile;

        const sharedProfileData = {
          middleName: middleName || topMiddleName || null,
          address, city, state, zipCode, gender, emergencyPhone,
          medicalConditions: medicalConditions || null,
          howHeardAboutUs: howHeardAboutUs || 'Online',
          studentNotes: studentNotes || null,
        };

        // Use upsert to handle GUEST_STUDENT who may not yet have a student row
        updatedProfile = await tx.student.upsert({
          where: { userId },
          update: {
            ...sharedProfileData,
            ...(dateOfBirth ? { dateOfBirth: new Date(dateOfBirth) } : {}),
          },
          create: {
            userId,
            ...sharedProfileData,
            dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : new Date(),
          },
        });
      }

      return { user: updatedUser, studentProfile: updatedProfile };
    });
  }
}
