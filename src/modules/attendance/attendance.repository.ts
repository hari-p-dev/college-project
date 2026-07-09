import prisma from '../../db/prisma';

type AttendanceStatusType = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

interface UpsertData {
  status: AttendanceStatusType;
  instructorNotes?: string;
  rosterId?: string;
  markedBy?: string;
}

interface AttendanceWhere {
  studentId: string;
  courseId?: string;
}

export function upsertAttendance(courseId: string, studentId: string, date: Date, data: UpsertData) {
  return prisma.attendance.upsert({
    where: { courseId_studentId_date: { courseId, studentId, date } },
    update: { status: data.status, instructorNotes: data.instructorNotes, markedBy: data.markedBy },
    create: { courseId, studentId, date, status: data.status, instructorNotes: data.instructorNotes, rosterId: data.rosterId, markedBy: data.markedBy },
  });
}

export function findByCourseAndDate(courseId: string, date: Date) {
  return prisma.attendance.findMany({
    where: { courseId, date },
    include: {
      student: {
        include: {
          user: { select: { firstName: true, lastName: true, email: true } },
        },
      },
    },
  });
}

export function findByStudent(studentId: string, courseId?: string) {
  const where: AttendanceWhere = { studentId };
  if (courseId) where.courseId = courseId;
  return prisma.attendance.findMany({
    where,
    include: {
      course: { select: { id: true, name: true, trainingMode: true } },
    },
    orderBy: { date: 'desc' },
  });
}

export function findById(id: string) {
  return prisma.attendance.findUnique({
    where: { id },
    include: { student: true },
  });
}

export function updateNotes(id: string, studentNotes: string) {
  return prisma.attendance.update({ where: { id }, data: { studentNotes } });
}
