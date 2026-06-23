import { Request, Response } from 'express';
import { ExamProctoringService } from './exam-proctoring.service';

const service = new ExamProctoringService();

export class ExamProctoringController {
  // POST /api/exam/register
  async register(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const { lessonId } = req.body;
      const session = await service.registerSession(user.userId, lessonId, user.tenantId);
      res.status(201).json({ success: true, data: session, message: 'Exam session registered' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // POST /api/exam/start/:sessionId
  async start(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const { browserInfo } = req.body;
      const ip = (req.ip ?? req.socket?.remoteAddress) as string | undefined;
      const session = await service.startSession(sessionId, user.userId, browserInfo, ip);
      res.json({ success: true, data: session, message: 'Exam started' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // POST /api/exam/violation/:sessionId
  async logViolation(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const { type, details } = req.body;
      const result = await service.logViolation(sessionId, user.userId, type, details);
      res.json({ success: true, data: result, message: 'Violation logged' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // POST /api/exam/snapshot/:sessionId
  async saveSnapshot(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const { imageBase64, triggerType } = req.body;
      const result = await service.saveSnapshot(sessionId, user.userId, imageBase64, triggerType ?? 'PERIODIC');
      res.json({ success: true, data: result, message: 'Snapshot saved' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // POST /api/exam/submit/:sessionId
  async submit(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const { answers, timeElapsedSecs } = req.body;
      const result = await service.submitExam(sessionId, user.userId, answers, timeElapsedSecs);
      res.json({ success: true, data: result, message: 'Exam submitted' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // GET /api/exam/session/:sessionId
  async getStatus(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const status = await service.getSessionStatus(sessionId, user.userId);
      res.json({ success: true, data: status });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // GET /api/exam/attempts/:lessonId
  async getAttempts(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const lessonId = req.params.lessonId as string;
      const data = await service.getAttemptCount(user.userId, lessonId);
      res.json({ success: true, data });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // ── Admin endpoints ───────────────────────────────────────────────────────

  // GET /api/exam/admin/sessions
  async listForReview(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessions = await service.getSessionsForReview(user.tenantId);
      res.json({ success: true, data: sessions });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // GET /api/exam/admin/sessions/:sessionId
  async getDetail(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const session = await service.getSessionDetail(sessionId, user.tenantId);
      res.json({ success: true, data: session });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // PATCH /api/exam/admin/sessions/:sessionId/review
  async review(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const sessionId = req.params.sessionId as string;
      const { action, notes } = req.body;
      const result = await service.reviewSession(sessionId, user.tenantId, user.userId, action, notes);
      res.json({ success: true, data: result, message: 'Session reviewed' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // POST /api/exam/admin/retest-grant
  async grantRetest(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const { studentId, lessonId } = req.body;
      if (!studentId || !lessonId) {
        return res.status(400).json({ success: false, error: 'studentId and lessonId are required' });
      }
      const result = await service.grantRetestAuthorization(studentId, lessonId, user.userId);
      res.json({ success: true, data: result, message: 'Retest authorized successfully' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // GET /api/exam/admin/retest-grants
  async listRetestGrants(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const result = await service.getRetestAuthorizations(user.tenantId);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // GET /api/exam/mcq-status/:lessonId  (student: check lock status)
  async getMcqStatus(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const lessonId = req.params.lessonId as string;
      const result = await service.getMcqLockStatus(user.userId, lessonId);
      res.json({ success: true, data: result });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // GET /api/exam/admin/reports/course/:courseId
  async getCourseReport(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const courseId = req.params.courseId as string;
      const report = await service.getCourseReportData(
        courseId,
        user.tenantId,
        user.role,
        user.branchId
      );
      res.json({ success: true, data: report });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }

  // POST /api/exam/mcq-request-retake/:lessonId (student: request a retake)
  async requestRetake(req: Request, res: Response) {
    try {
      const user = (req as any).user;
      const lessonId = req.params.lessonId as string;
      const result = await service.requestRetake(user.userId, lessonId);
      res.json({ success: true, data: result, message: 'Retake requested successfully' });
    } catch (err: any) {
      res.status(err.status || 500).json({ success: false, error: err.message });
    }
  }
}
