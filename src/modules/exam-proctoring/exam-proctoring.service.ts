import prisma from '../../db/prisma';
import { ExamProctoringRepository } from './exam-proctoring.repository';

const repo = new ExamProctoringRepository();

const AUTO_FAIL_THRESHOLD = 3; // violations before auto-fail

export class ExamProctoringService {
  // ── 1. Register session ───────────────────────────────────────────────────
  async registerSession(userId: string, lessonId: string, tenantId?: string | null) {
    // Resolve studentId from userId
    const student = await prisma.student.findUnique({ where: { userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

    // Verify the lesson is a proctored MCQ
    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: {
        id: true,
        type: true,
        isProctoredExam: true,
        examMaxAttempts: true,
        mcq: { select: { id: true } },
        chapter: { select: { course: { select: { tenantId: true } } } },
      },
    });
    if (!lesson) throw Object.assign(new Error('Lesson not found'), { status: 404 });
    if (lesson.type !== 'MCQ' || !lesson.isProctoredExam) {
      throw Object.assign(new Error('This lesson is not a proctored exam'), { status: 400 });
    }
    if (!lesson.mcq) {
      throw Object.assign(new Error('No MCQ questions found for this lesson'), { status: 400 });
    }

    // Reuse existing REGISTERED session if one already exists
    const existingSession = await prisma.examSession.findFirst({
      where: {
        studentId: student.id,
        lessonId,
        status: 'REGISTERED',
      },
    });
    if (existingSession) {
      return existingSession;
    }

    // Enforce attempt limit unless they have an active retest authorization
    const attemptCount = await repo.countAttempts(student.id, lessonId);
    const authorization = await prisma.retestAuthorization.findUnique({
      where: { studentId_lessonId: { studentId: student.id, lessonId } },
    });

    const hasActiveAuthorization = authorization && authorization.authorized;

    if (attemptCount >= lesson.examMaxAttempts && !hasActiveAuthorization) {
      throw Object.assign(
        new Error(`Maximum ${lesson.examMaxAttempts} attempt(s) reached for this exam. Please request a retake.`),
        { status: 403, code: 'ATTEMPTS_EXHAUSTED' }
      );
    }

    if (attemptCount > 0) {
      // Check for any prior completed/failed exam session — mcqSubmission records only
      // exist for passed exams, so we must check examSession directly to catch failures too.
      const priorSession = await prisma.examSession.findFirst({
        where: {
          studentId: student.id,
          lessonId,
          status: { in: ['COMPLETED', 'FLAGGED', 'AUTO_FAILED', 'REVIEWED'] },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (priorSession) {
        if (!hasActiveAuthorization) {
          const passed = priorSession.passed ?? false;
          const verb = passed ? 'passed' : 'attempted';
          throw Object.assign(
            new Error(`You have already ${verb} this exam. Please request a retake.`),
            { status: 403, code: 'RETEST_LOCKED', passed }
          );
        }

        // Consume the authorization (one-time use)
        await prisma.retestAuthorization.update({
          where: { studentId_lessonId: { studentId: student.id, lessonId } },
          data: { authorized: false },
        });
      }
    }
    // ──────────────────────────────────────────────────────────────────

    // Resolve tenantId: prefer the one from the user token, fall back to the course's tenant
    const resolvedTenantId = tenantId || (lesson as any).chapter?.course?.tenantId;
    if (!resolvedTenantId) {
      throw Object.assign(new Error('Could not determine tenant for this exam session'), { status: 400 });
    }

    return repo.createSession({
      studentId: student.id,
      lessonId,
      tenantId: resolvedTenantId,
      attempt: attemptCount + 1,
    });
  }

  // ── 2. Start session ──────────────────────────────────────────────────────
  async startSession(sessionId: string, userId: string, browserInfo?: string, ipAddress?: string) {
    const session = await this.getAndAuthorize(sessionId, userId);
    if (session.status !== 'REGISTERED') {
      throw Object.assign(new Error('Session already started or completed'), { status: 400 });
    }

    return repo.updateSession(sessionId, {
      status: 'IN_PROGRESS',
      startedAt: new Date(),
      browserInfo,
      ipAddress,
    });
  }

  // ── 3. Log violation ──────────────────────────────────────────────────────
  async logViolation(sessionId: string, userId: string, type: string, details?: string) {
    const session = await this.getAndAuthorize(sessionId, userId, true);
    if (session.status !== 'IN_PROGRESS') {
      throw Object.assign(new Error('No active exam session'), { status: 400 });
    }

    await repo.appendViolation(sessionId, {
      type,
      details,
      timestamp: new Date().toISOString(),
    });

    // Check if auto-fail threshold is reached
    const newCount = (session.violationCount ?? 0) + 1;
    const lesson = session.lesson as any;
    const maxViolations = lesson?.examMaxViolations ?? AUTO_FAIL_THRESHOLD;
    if (newCount >= maxViolations) {
      const totalQuestions = lesson?.mcq?.questions?.length ?? 0;
      await repo.updateSession(sessionId, {
        status: 'AUTO_FAILED',
        autoFailed: true,
        passed: false,
        score: 0,
        totalQuestions,
        submittedAt: new Date(),
        completedAt: new Date(),
      });
      return { autoFailed: true, violations: newCount };
    }

    return { autoFailed: false, violations: newCount, remaining: maxViolations - newCount };
  }

  // ── 4. Save webcam snapshot ───────────────────────────────────────────────
  async saveSnapshot(
    sessionId: string,
    userId: string,
    imageBase64: string,
    triggerType: string
  ) {
    const session = await this.getAndAuthorize(sessionId, userId);
    if (session.status !== 'IN_PROGRESS') {
      throw Object.assign(new Error('No active exam session'), { status: 400 });
    }

    await repo.appendSnapshot(sessionId, {
      imageBase64,
      triggerType,
      timestamp: new Date().toISOString(),
    });

    return { saved: true };
  }

  // ── 5. Submit exam ────────────────────────────────────────────────────────
  async submitExam(
    sessionId: string,
    userId: string,
    answers: Record<string, string | number>,
    timeElapsedSecs?: number
  ) {
    const session = await this.getAndAuthorize(sessionId, userId, true);
    if (session.status !== 'IN_PROGRESS') {
      throw Object.assign(new Error('No active exam session to submit'), { status: 400 });
    }

    const lesson = session.lesson as any;
    const questions: any[] = lesson?.mcq?.questions ?? [];
    if (questions.length === 0) {
      throw Object.assign(new Error('No questions found for this exam'), { status: 400 });
    }

    // Grade answers
    let correct = 0;
    for (const q of questions) {
      const key = q.id || questions.indexOf(q).toString();
      const studentAnswer = answers[key];
      if (studentAnswer !== undefined) {
        const correctOptionText = Array.isArray(q.options) ? q.options[q.correctAnswer] : undefined;
        if (typeof studentAnswer === 'string') {
          if (studentAnswer === correctOptionText) correct++;
        } else if (typeof studentAnswer === 'number') {
          if (studentAnswer === q.correctAnswer) correct++;
        }
      }
    }

    const passScore = lesson.examPassScore ?? 70;
    const percentage = Math.round((correct / questions.length) * 100);
    const passed = percentage >= passScore;

    // Compute integrity score (0–100): penalise violations
    const violations = session.violationCount ?? 0;
    const integrityScore = Math.max(0, 100 - violations * 20);

    // Flag if integrity is low (≤60) or violation count is high
    const shouldFlag = integrityScore <= 60 || violations >= 2;
    const finalStatus = shouldFlag ? 'FLAGGED' : 'COMPLETED';

    await repo.updateSession(sessionId, {
      status: finalStatus,
      score: correct,
      totalQuestions: questions.length,
      passed,
      integrityScore,
      timeElapsedSecs,
      answers,
      submittedAt: new Date(),
      completedAt: new Date(),
    });

    if (passed && !shouldFlag) {
      // 1. Complete the lesson in DB
      await prisma.lessonCompletion.upsert({
        where: {
          studentId_lessonId: { studentId: session.studentId, lessonId: session.lessonId }
        },
        create: { studentId: session.studentId, lessonId: session.lessonId },
        update: {}
      });

      // 2. Create MCQ submission record
      await prisma.mcqSubmission.create({
        data: {
          studentId: session.studentId,
          lessonId: session.lessonId,
          score: correct,
          total: questions.length,
          passed: true,
          answers: answers as any,
        }
      });

      // 3. Recalculate progress & update enrollment
      const courseId = lesson.chapter.courseId;
      const totalLessons = await prisma.lesson.count({
        where: {
          chapter: { courseId }
        }
      });
      const completedCount = await prisma.lessonCompletion.count({
        where: {
          studentId: session.studentId,
          lesson: {
            chapter: { courseId }
          }
        }
      });
      const progress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      const updateData: any = { progress: Math.min(100, Math.max(0, progress)) };
      if (progress >= 100) {
        updateData.status = 'COMPLETED';
        updateData.completedAt = new Date();
      }
      await prisma.enrollment.updateMany({
        where: { studentId: session.studentId, courseId },
        data: updateData
      });
    } else if (!passed) {
      // Create MCQ submission record for the failed attempt
      await prisma.mcqSubmission.create({
        data: {
          studentId: session.studentId,
          lessonId: session.lessonId,
          score: correct,
          total: questions.length,
          passed: false,
          answers: answers as any,
        }
      });
    }

    const correctAnswers: Record<string, string> = {};
    for (const q of questions) {
      correctAnswers[q.id] = Array.isArray(q.options) ? q.options[q.correctAnswer] : '';
    }

    return {
      score: correct,
      totalQuestions: questions.length,
      percentage,
      passed,
      integrityScore,
      status: finalStatus,
      flagged: shouldFlag,
      correctAnswers,
    };
  }

  // ── 6. Get session status (for student polling) ───────────────────────────
  async getSessionStatus(sessionId: string, userId: string) {
    const session = await this.getAndAuthorize(sessionId, userId);
    return {
      id: session.id,
      status: session.status,
      violationCount: session.violationCount,
      autoFailed: session.autoFailed,
      startedAt: session.startedAt,
    };
  }

  // ── 7. Get attempt count for student ─────────────────────────────────────
  async getAttemptCount(userId: string, lessonId: string) {
    const student = await prisma.student.findUnique({ where: { userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

    const lesson = await prisma.lesson.findUnique({
      where: { id: lessonId },
      select: { examMaxAttempts: true },
    });
    if (!lesson) throw Object.assign(new Error('Lesson not found'), { status: 404 });

    const attempts = await repo.countAttempts(student.id, lessonId);
    return {
      attempts,
      maxAttempts: lesson.examMaxAttempts,
      remaining: Math.max(0, lesson.examMaxAttempts - attempts),
      canAttempt: attempts < lesson.examMaxAttempts,
    };
  }

  // ── 8. Admin: list sessions for review ───────────────────────────────────
  async getSessionsForReview(tenantId: string) {
    const sessions = await repo.findSessionsForReview(tenantId);
    return sessions.map((s: any) => ({
      id: s.id,
      studentName: `${s.student.user.firstName} ${s.student.user.lastName}`,
      studentEmail: s.student.user.email,
      lessonTitle: s.lesson.title,
      courseName: s.lesson.chapter?.course?.name ?? 'Unknown',
      courseId: s.lesson.chapter?.course?.id ?? null,
      status: s.status,
      score: s.score,
      totalQuestions: s.totalQuestions ?? s.lesson?.mcq?.questions?.length ?? null,
      passed: s.passed,
      integrityScore: s.integrityScore,
      violationCount: s.violationCount,
      autoFailed: s.autoFailed,
      snapshotCount: Array.isArray(s.webcamSnapshots) ? s.webcamSnapshots.length : 0,
      submittedAt: s.submittedAt,
      reviewedAt: s.reviewedAt,
      attempt: s.attempt,
      completedAt: s.completedAt,
    }));
  }

  // ── 9. Admin: get full session detail ────────────────────────────────────
  async getSessionDetail(sessionId: string, tenantId: string) {
    const session = await repo.findSessionById(sessionId);
    if (!session) throw Object.assign(new Error('Session not found'), { status: 404 });
    if ((session as any).tenantId !== tenantId) {
      throw Object.assign(new Error('Forbidden'), { status: 403 });
    }
    if (session.totalQuestions == null) {
      const questionsCount = (session as any).lesson?.mcq?.questions?.length;
      session.totalQuestions = questionsCount ?? null;
    }
    return session;
  }

  // ── 10. Admin: review decision ────────────────────────────────────────────
  async reviewSession(
    sessionId: string,
    tenantId: string,
    reviewerUserId: string,
    action: 'APPROVE' | 'REJECT' | 'REQUEST_RETAKE',
    notes?: string
  ) {
    const session = await repo.findSessionById(sessionId);
    if (!session) throw Object.assign(new Error('Session not found'), { status: 404 });
    if ((session as any).tenantId !== tenantId) {
      throw Object.assign(new Error('Forbidden'), { status: 403 });
    }

    let passed: boolean | undefined = session.passed ?? undefined;
    if (action === 'APPROVE') passed = true;
    if (action === 'REJECT') passed = false;

    await repo.updateSession(sessionId, {
      status: 'REVIEWED',
      passed,
      reviewedBy: reviewerUserId,
      reviewNotes: notes,
      reviewedAt: new Date(),
    });

    if (action === 'APPROVE') {
      const lesson = session.lesson as any;
      const questionsCount = lesson?.mcq?.questions?.length ?? 0;
      const score = session.score ?? 0;

      // 1. Complete the lesson in DB
      await prisma.lessonCompletion.upsert({
        where: {
          studentId_lessonId: { studentId: session.studentId, lessonId: session.lessonId }
        },
        create: { studentId: session.studentId, lessonId: session.lessonId },
        update: {}
      });

      // 2. Create MCQ submission record
      await prisma.mcqSubmission.create({
        data: {
          studentId: session.studentId,
          lessonId: session.lessonId,
          score: score,
          total: questionsCount,
          passed: true,
          answers: {},
        }
      });

      // 3. Recalculate progress & update enrollment
      const courseId = lesson.chapter.courseId;
      const totalLessons = await prisma.lesson.count({
        where: {
          chapter: { courseId }
        }
      });
      const completedCount = await prisma.lessonCompletion.count({
        where: {
          studentId: session.studentId,
          lesson: {
            chapter: { courseId }
          }
        }
      });
      const progress = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

      const updateData: any = { progress: Math.min(100, Math.max(0, progress)) };
      if (progress >= 100) {
        updateData.status = 'COMPLETED';
        updateData.completedAt = new Date();
      }
      await prisma.enrollment.updateMany({
        where: { studentId: session.studentId, courseId },
        data: updateData
      });
    }

    // If REQUEST_RETAKE: reset attempt counter by creating a fresh REGISTERED session
    if (action === 'REQUEST_RETAKE') {
      const attemptCount = await repo.countAttempts(session.studentId, session.lessonId);
      await repo.createSession({
        studentId: session.studentId,
        lessonId: session.lessonId,
        tenantId,
        attempt: attemptCount + 1,
      });
    }

    return { success: true, action };
  }

  // ── 11. Student: get MCQ lock status for a lesson ─────────────────────────
  async getMcqLockStatus(userId: string, lessonId: string) {
    const student = await prisma.student.findUnique({ where: { userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

    // mcqSubmission is only created on pass — check examSession for failures too
    const submission = await prisma.mcqSubmission.findFirst({
      where: { studentId: student.id, lessonId },
      orderBy: { createdAt: 'desc' },
    });

    const lastSession = await prisma.examSession.findFirst({
      where: {
        studentId: student.id,
        lessonId,
        status: { in: ['COMPLETED', 'FLAGGED', 'AUTO_FAILED', 'REVIEWED'] },
      },
      orderBy: { createdAt: 'desc' },
    });

    // An active session in REGISTERED or IN_PROGRESS state means the student is currently authorized to attempt/resume
    const activeSession = await prisma.examSession.findFirst({
      where: {
        studentId: student.id,
        lessonId,
        status: { in: ['REGISTERED', 'IN_PROGRESS'] },
      },
    });

    const authorization = await prisma.retestAuthorization.findUnique({
      where: { studentId_lessonId: { studentId: student.id, lessonId } },
    });

    const attempts = await repo.countAttempts(student.id, lessonId);
    const hasAttempted = attempts > 0 || !!submission;
    const isLocked = activeSession ? false : (hasAttempted && !(authorization?.authorized ?? false));

    // Prefer mcqSubmission for pass/score data; fall back to session for failures
    const passed = submission?.passed ?? lastSession?.passed ?? null;
    const score = submission?.score ?? lastSession?.score ?? null;

    return {
      locked: isLocked,
      attempted: hasAttempted,
      passed,
      score,
      total: submission?.total ?? null,
      retestAuthorized: authorization?.authorized ?? false,
      retestRequested: authorization?.requested ?? false,
      submittedAt: submission?.createdAt ?? lastSession?.submittedAt ?? null,
      attempts,
    };
  }

  // ── 12. Admin: grant a retest authorization ───────────────────────────────
  async grantRetestAuthorization(studentId: string, lessonId: string, grantedByUserId: string) {
    // Verify student exists
    const student = await prisma.student.findUnique({ where: { id: studentId } });
    if (!student) throw Object.assign(new Error('Student not found'), { status: 404 });

    // Verify lesson exists
    const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true, title: true } });
    if (!lesson) throw Object.assign(new Error('Lesson not found'), { status: 404 });

    // Upsert: set authorized=true, requested=false
    const auth = await prisma.retestAuthorization.upsert({
      where: { studentId_lessonId: { studentId, lessonId } },
      create: { studentId, lessonId, authorized: true, requested: false, grantedBy: grantedByUserId },
      update: { authorized: true, requested: false, grantedBy: grantedByUserId, updatedAt: new Date() },
    });

    return { authorized: auth.authorized, studentId, lessonId, lessonTitle: lesson.title };
  }

  // ── 13. Admin: list all retest authorizations for the tenant ──────────────
  async getRetestAuthorizations(tenantId: string) {
    const authorizations = await prisma.retestAuthorization.findMany({
      where: {
        OR: [
          { student: { tenantId } },
          { lesson: { chapter: { course: { tenantId } } } }
        ]
      },
      include: {
        student: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        lesson: { select: { title: true, chapter: { select: { course: { select: { id: true, name: true } } } } } },
      },
      orderBy: { updatedAt: 'desc' },
    });

    return authorizations.map((a: any) => ({
      id: a.id,
      studentId: a.studentId,
      lessonId: a.lessonId,
      authorized: a.authorized,
      requested: (a as any).requested ?? false,
      studentName: `${a.student.user.firstName} ${a.student.user.lastName}`,
      studentEmail: a.student.user.email,
      lessonTitle: a.lesson.title,
      courseId: a.lesson.chapter?.course?.id ?? null,
      courseName: a.lesson.chapter?.course?.name ?? 'Unknown',
      grantedBy: a.grantedBy,
      updatedAt: a.updatedAt,
    }));
  }

  // ── 14. Student: request a retest authorization ───────────────────────────
  async requestRetake(userId: string, lessonId: string) {
    const student = await prisma.student.findUnique({ where: { userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

    const auth = await prisma.retestAuthorization.upsert({
      where: { studentId_lessonId: { studentId: student.id, lessonId } },
      create: { studentId: student.id, lessonId, authorized: false, requested: true },
      update: { authorized: false, requested: true, updatedAt: new Date() },
    });

    return { success: true, requested: auth.requested, authorized: auth.authorized };
  }

  // ── 15. Admin: get course-based report ─────────────────────────────────────
  async getCourseReportData(courseId: string, tenantId: string, role: string, userBranchId?: string | null) {
    const course = await prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        tenantId: true,
        branchId: true,
        name: true,
      },
    });

    if (!course) {
      throw Object.assign(new Error('Course not found'), { status: 404 });
    }

    if (role !== 'SUPER_ADMIN' && course.tenantId !== tenantId) {
      throw Object.assign(new Error('Forbidden: Not authorized for this course'), { status: 403 });
    }

    if (role === 'BRANCH_ADMIN' && userBranchId && course.branchId !== userBranchId) {
      throw Object.assign(new Error('Forbidden: Not authorized for this branch course'), { status: 403 });
    }

    const lessons = await prisma.lesson.findMany({
      where: {
        type: 'MCQ',
        isProctoredExam: true,
        chapter: {
          courseId: courseId,
        },
      },
      select: {
        id: true,
        title: true,
        mcq: {
          select: {
            questions: true,
          },
        },
      },
    });

    const lessonIds = lessons.map(l => l.id);

    const sessions = await prisma.examSession.findMany({
      where: {
        lessonId: { in: lessonIds },
        status: { in: ['COMPLETED', 'FLAGGED', 'AUTO_FAILED', 'REVIEWED'] },
      },
      include: {
        student: {
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
                email: true,
                phone: true,
              },
            },
          },
        },
        lesson: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: { submittedAt: 'desc' },
    });

    return sessions.map((session: any) => {
      const matchLesson = lessons.find(l => l.id === session.lessonId);
      const questions: any[] = matchLesson?.mcq?.questions ?? [];
      const userAnswers: any = session.answers ?? {};
      
      const questionScoring = questions.map((q: any, qIdx: number) => {
        const key = q.id || qIdx.toString();
        const studentAns = userAnswers[key];

        let correct = false;
        if (studentAns !== undefined) {
          const correctOptionText = Array.isArray(q.options) ? q.options[q.correctAnswer] : undefined;
          if (typeof studentAns === 'string') {
            correct = studentAns === correctOptionText;
          } else if (typeof studentAns === 'number') {
            correct = studentAns === q.correctAnswer;
          }
        }

        return {
          questionId: q.id || key,
          questionText: q.question,
          studentAnswer: studentAns ?? null,
          correctAnswerText: Array.isArray(q.options) ? q.options[q.correctAnswer] : null,
          isCorrect: correct,
          score: correct ? 1 : 0,
        };
      });

      return {
        id: session.id,
        studentName: `${session.student.user.firstName} ${session.student.user.lastName}`,
        studentPhone: session.student.user.phone || session.student.emergencyPhone || '—',
        studentEmail: session.student.user.email,
        lessonTitle: session.lesson.title,
        status: session.status,
        score: session.score,
        totalQuestions: session.totalQuestions ?? questions.length,
        submittedAt: session.submittedAt,
        attempt: session.attempt,
        questionsScoring: session.answers ? questionScoring : null,
      };
    });
  }

  // ── Internal: get session and verify student ownership ───────────────────
  private async getAndAuthorize(sessionId: string, userId: string, includeLesson = false) {
    const student = await prisma.student.findUnique({ where: { userId } });
    if (!student) throw Object.assign(new Error('Student profile not found'), { status: 404 });

    const session = includeLesson
      ? await repo.findSessionById(sessionId)
      : await prisma.examSession.findUnique({
          where: { id: sessionId },
          select: {
            id: true,
            studentId: true,
            tenantId: true,
            status: true,
            violationCount: true,
            autoFailed: true,
            startedAt: true,
          },
        });

    if (!session) throw Object.assign(new Error('Exam session not found'), { status: 404 });
    if ((session as any).studentId !== student.id) {
      throw Object.assign(new Error('Forbidden: not your session'), { status: 403 });
    }

    return session as any;
  }
}
