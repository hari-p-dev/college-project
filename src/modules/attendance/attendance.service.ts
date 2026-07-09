import prisma from '../../db/prisma';
import * as repo from './attendance.repository';

type AttendanceStatusType = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export class AttendanceService {
  async submitAttendance(courseId: string, userId: string, tenantId: string, data: {
    date: string; rosterId?: string;
    records: { studentId: string; status: AttendanceStatusType; instructorNotes?: string }[];
  }) {
    // Verify course belongs to tenant and is OFFLINE mode
    const course = await prisma.course.findFirst({
      where: { id: courseId, tenantId, trainingMode: 'OFFLINE' },
    });
    if (!course) throw Object.assign(new Error('Course not found or not an offline course'), { status: 404 });

    const attendanceDate = new Date(data.date);
    attendanceDate.setUTCHours(0, 0, 0, 0);

    const results = await Promise.all(
      data.records.map(record =>
        repo.upsertAttendance(courseId, record.studentId, attendanceDate, {
          status: record.status,
          instructorNotes: record.instructorNotes,
          rosterId: data.rosterId,
          markedBy: userId,
        })
      )
    );

    return results;
  }

  async getAttendanceByDate(courseId: string, tenantId: string, date: string) {
    const course = await prisma.course.findFirst({ where: { id: courseId, tenantId } });
    if (!course) throw Object.assign(new Error('Course not found'), { status: 404 });

    const attendanceDate = new Date(date);
    attendanceDate.setUTCHours(0, 0, 0, 0);

    // Get all enrolled students for this course
    const enrollments = await prisma.enrollment.findMany({
      where: { courseId, status: { in: ['ACTIVE', 'COMPLETED'] } },
      include: {
        student: {
          include: {
            user: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
    });

    // Get existing attendance records for this date
    const existingRecords = await repo.findByCourseAndDate(courseId, attendanceDate);
    const recordMap = new Map(existingRecords.map((r: any) => [r.studentId, r]));

    // Merge: return all enrolled students with their attendance status (or default PRESENT)
    return enrollments.map((enrollment: any) => {
      const existing = recordMap.get(enrollment.studentId);
      return {
        studentId: enrollment.studentId,
        status: existing?.status || 'PRESENT',
        instructorNotes: existing?.instructorNotes || '',
        studentNotes: existing?.studentNotes || '',
        student: enrollment.student,
      };
    });
  }

  async getStudentHistory(studentId: string, tenantId: string, courseId?: string) {
    // Verify student belongs to tenant
    const student = await prisma.student.findFirst({ where: { id: studentId, tenantId } });
    if (!student) throw Object.assign(new Error('Student not found'), { status: 404 });

    return repo.findByStudent(studentId, courseId);
  }

  async updateStudentNotes(attendanceId: string, studentId: string, notes: string) {
    const attendance = await repo.findById(attendanceId);
    if (!attendance) throw Object.assign(new Error('Attendance record not found'), { status: 404 });
    if (attendance.studentId !== studentId) throw Object.assign(new Error('Unauthorized'), { status: 403 });

    return repo.updateNotes(attendanceId, notes);
  }
}
