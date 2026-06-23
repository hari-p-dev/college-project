import prisma from '../../db/prisma';
import { ExamSessionStatus } from '@prisma/client';

const MAX_SNAPSHOTS = 20;

export class ExamProctoringRepository {
  // ── Session CRUD ──────────────────────────────────────────────────────────

  async createSession(data: {
    studentId: string;
    lessonId: string;
    tenantId: string;
    attempt?: number;
  }) {
    return prisma.examSession.create({
      data: {
        studentId: data.studentId,
        lessonId:  data.lessonId,
        tenantId:  data.tenantId,
        attempt:   data.attempt ?? undefined,
      },
    });
  }

  async findSessionById(id: string) {
    return prisma.examSession.findUnique({
      where: { id },
      include: {
        student: {
          include: {
            user: {
              select: { firstName: true, lastName: true, email: true },
            },
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            examTimeLimit: true,
            examMaxAttempts: true,
            examPassScore: true,
            isProctoredExam: true,
            examMaxViolations: true,
            mcq: { select: { questions: true } },
            chapter: {
              select: {
                id: true,
                courseId: true,
              },
            },
          },
        },
      },
    });
  }

  async findSessionByStudentAndLesson(studentId: string, lessonId: string) {
    return prisma.examSession.findFirst({
      where: { studentId, lessonId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async countAttempts(studentId: string, lessonId: string) {
    return prisma.examSession.count({
      where: {
        studentId,
        lessonId,
        status: { not: 'REGISTERED' }, // only count sessions that actually started
      },
    });
  }

  async updateSession(id: string, data: Partial<{
    status: ExamSessionStatus;
    score: number;
    totalQuestions: number;
    passed: boolean;
    integrityScore: number;
    violationCount: number;
    violations: any;
    autoFailed: boolean;
    registrationPhoto: string;
    webcamSnapshots: any;
    browserInfo: string;
    ipAddress: string;
    timeElapsedSecs: number;
    answers: any;
    reviewedBy: string;
    reviewNotes: string;
    reviewedAt: Date;
    startedAt: Date;
    submittedAt: Date;
    completedAt: Date;
  }>) {
    return prisma.examSession.update({ where: { id }, data });
  }

  // ── Violation / snapshot helpers ──────────────────────────────────────────

  async appendViolation(id: string, violation: {
    type: string;
    details?: string;
    timestamp: string;
  }) {
    const session = await prisma.examSession.findUnique({
      where: { id },
      select: { violations: true, violationCount: true },
    });
    if (!session) throw Object.assign(new Error('Session not found'), { status: 404 });

    const existing = Array.isArray(session.violations) ? session.violations : [];
    const updated = [...existing, violation];

    return prisma.examSession.update({
      where: { id },
      data: {
        violations: updated,
        violationCount: { increment: 1 },
      },
    });
  }

  async appendSnapshot(id: string, snapshot: {
    imageBase64: string;
    triggerType: string;
    timestamp: string;
  }) {
    const session = await prisma.examSession.findUnique({
      where: { id },
      select: { webcamSnapshots: true },
    });
    if (!session) throw Object.assign(new Error('Session not found'), { status: 404 });

    const existing = Array.isArray(session.webcamSnapshots) ? session.webcamSnapshots : [];
    if (existing.length >= MAX_SNAPSHOTS) return null; // cap enforced silently

    const updated = [...existing, snapshot];
    return prisma.examSession.update({
      where: { id },
      data: { webcamSnapshots: updated },
    });
  }

  // ── Admin queries ─────────────────────────────────────────────────────────

  async findSessionsForReview(tenantId: string, status?: ExamSessionStatus) {
    return prisma.examSession.findMany({
      where: {
        tenantId,
        ...(status ? { status } : { status: { in: ['FLAGGED', 'REVIEWED', 'AUTO_FAILED', 'COMPLETED'] } }),
      },
      include: {
        student: {
          include: {
            user: {
              select: { firstName: true, lastName: true, email: true },
            },
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
            mcq: { select: { questions: true } },
            chapter: {
              select: {
                course: { select: { id: true, name: true } },
              },
            },
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });
  }
}
