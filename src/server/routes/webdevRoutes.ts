import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import {
  csrfOriginGuard,
  getClientIp,
  requireAdmin,
  type AuthenticatedRequest,
} from '../middleware/auth';
import {
  optionalStudentAuth,
  requireStudentAuth,
  type StudentAuthenticatedRequest,
} from '../middleware/studentAuth';
import { webdevRepository } from '../services/webdevRepository';
import { cmsRepository } from '../services/cmsRepository';

export const webdevRouter = Router();

// Rate limiter for public certificate verification (30 requests / minute / IP)
const verifyBuckets = new Map<string, { count: number; resetAt: number }>();
function verifyRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const bucket = verifyBuckets.get(ip);
  if (bucket && bucket.resetAt > now) {
    if (bucket.count >= 30) {
      res.status(429).json({
        success: false,
        error: 'Too many verification requests. Please wait a minute and try again.',
      });
      return;
    }
    bucket.count += 1;
  } else {
    verifyBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
  }
  next();
}

const enrollmentSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required (min 2 characters).').max(120),
  email: z.string().trim().email('Please enter a valid email address.').max(190),
  phone: z
    .string()
    .trim()
    .max(30)
    .optional()
    .or(z.literal('')),
  country: z.string().trim().min(2, 'Country is required.').max(100),
  state: z.string().trim().min(2, 'State is required.').max(100),
  city: z.string().trim().min(2, 'City is required.').max(100),
  collegeName: z
    .string()
    .trim()
    .max(160)
    .optional()
    .or(z.literal('')),
});

const noteProgressSchema = z.object({
  noteId: z.string().trim().min(1).max(96),
  completed: z.boolean(),
});

const progressExamSchema = z.object({
  attemptId: z.string().trim().min(5).max(64),
  answers: z.record(z.string(), z.number().int().min(0).max(3)).default({}),
  markedForReview: z.array(z.string().trim().min(1).max(64)).max(150).optional(),
});

const submitExamSchema = z.object({
  attemptId: z.string().trim().min(5).max(64),
  answers: z.record(z.string(), z.number().int().min(0).max(3)).default({}),
  autoSubmitted: z.boolean().optional(),
});

function sendError(res: Response, err: any, fallback = 'Request failed.'): void {
  const status = Number(err?.statusCode) || 500;
  res.status(status).json({
    success: false,
    error: status >= 500 ? (err?.message || fallback) : err?.message || fallback,
    ...(err?.code ? { code: err.code } : {}),
    ...(err?.missingQuestions ? { missingQuestions: err.missingQuestions } : {}),
    ...(err?.existing ? { data: err.existing } : {}),
  });
}

// ---------- Public Course Info ----------
webdevRouter.get('/webdev/course', optionalStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const data = await webdevRepository.getCourseInfo(req.studentUser?.uid, courseId);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Failed to load course information.');
  }
});

// ---------- Student Enrollment ----------
webdevRouter.post('/webdev/enroll', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = enrollmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Please check all required enrollment fields.',
      });
      return;
    }

    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : undefined;
    const data = parsed.data;
    const enrollment = await webdevRepository.enrollStudent(
      req.studentUser!.uid,
      {
        fullName: data.fullName,
        email: data.email || req.studentUser!.email,
        phone: data.phone || undefined,
        country: data.country,
        state: data.state,
        city: data.city,
        collegeName: data.collegeName || undefined,
      },
      courseId
    );
    res.status(201).json({ success: true, data: enrollment });
  } catch (err) {
    sendError(res, err, 'Unable to complete enrollment.');
  }
});

webdevRouter.put('/webdev/enrollment', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = enrollmentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Please check all required enrollment fields.',
      });
      return;
    }

    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : undefined;
    const data = parsed.data;
    const updated = await webdevRepository.updateEnrollment(
      req.studentUser!.uid,
      {
        fullName: data.fullName,
        email: data.email || req.studentUser!.email,
        phone: data.phone || undefined,
        country: data.country,
        state: data.state,
        city: data.city,
        collegeName: data.collegeName || undefined,
      },
      courseId
    );
    res.json({ success: true, data: updated });
  } catch (err) {
    sendError(res, err, 'Unable to update enrollment details.');
  }
});

// ---------- Notes & Progress ----------
webdevRouter.get('/webdev/notes', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const data = await webdevRepository.getCourseNotes(req.studentUser!.uid, courseId);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Failed to load course study notes.');
  }
});

webdevRouter.post('/webdev/progress/note', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = noteProgressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, error: 'Invalid topic progress payload.' });
      return;
    }
    const courseId = typeof req.body?.courseId === 'string' ? req.body.courseId : undefined;
    const progress = await webdevRepository.setNoteCompletion(
      req.studentUser!.uid,
      parsed.data.noteId,
      parsed.data.completed,
      courseId
    );
    res.json({ success: true, data: progress });
  } catch (err) {
    sendError(res, err, 'Unable to update topic progress.');
  }
});

webdevRouter.get('/webdev/progress', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const data = await webdevRepository.getStudentProgress(req.studentUser!.uid, courseId);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Failed to load student progress.');
  }
});

// ---------- Final Examination (Randomized 100 MCQs, 90 min, Server-Side Grading Only) ----------
webdevRouter.get('/webdev/exam/active', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const data = await webdevRepository.getActiveExam(req.studentUser!.uid, courseId);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Unable to check active examination.');
  }
});

webdevRouter.post('/webdev/exam/start', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const startSchema = z.object({
      paymentOrderId: z.string().trim().min(5).max(80).optional(),
      courseId: z.string().trim().min(2).max(80).optional(),
    });
    const parsed = startSchema.safeParse(req.body || {});
    const paymentOrderId = parsed.success ? parsed.data.paymentOrderId : undefined;
    const courseId = parsed.success ? parsed.data.courseId : undefined;
    const data = await webdevRepository.startExam(req.studentUser!.uid, paymentOrderId, courseId);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Unable to start the final examination.');
  }
});

webdevRouter.put('/webdev/exam/progress', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = progressExamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: 'Invalid exam progress payload.',
      });
      return;
    }

    const data = await webdevRepository.saveExamProgress(
      req.studentUser!.uid,
      parsed.data.attemptId,
      parsed.data.answers,
      parsed.data.markedForReview
    );
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Unable to save examination progress.');
  }
});

webdevRouter.post('/webdev/exam/submit', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const parsed = submitExamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: 'Invalid exam submission payload.',
      });
      return;
    }

    const result = await webdevRepository.submitExam(
      req.studentUser!.uid,
      parsed.data.attemptId,
      parsed.data.answers,
      { autoSubmitted: parsed.data.autoSubmitted }
    );
    res.json({ success: true, data: result });
  } catch (err) {
    sendError(res, err, 'Failed to submit examination.');
  }
});

webdevRouter.get('/webdev/result/:attemptId', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const data = await webdevRepository.getAttemptResult(req.studentUser!.uid, req.params.attemptId);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Failed to load examination result.');
  }
});

// ---------- Student Certificate ----------
webdevRouter.get('/webdev/certificate', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const cert = await webdevRepository.getCertificate(req.studentUser!.uid, courseId);
    res.json({ success: true, data: cert });
  } catch (err) {
    sendError(res, err, 'Failed to load certificate record.');
  }
});

webdevRouter.get('/webdev/certificate/download', requireStudentAuth, async (req: StudentAuthenticatedRequest, res: Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const { filename, buffer } = await webdevRepository.getCertificatePdfBuffer(req.studentUser!.uid, courseId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  } catch (err) {
    sendError(res, err, 'Failed to download certificate PDF.');
  }
});

// ---------- Public Verification (Rate-Limited, Non-PII Only) ----------
webdevRouter.get('/certificates/verify/:certificateId', verifyRateLimiter, async (req: Request, res: Response) => {
  try {
    const result = await webdevRepository.verifyCertificatePublic(req.params.certificateId);
    res.setHeader('Cache-Control', 'no-store');
    res.json({ success: true, data: result });
  } catch (err) {
    sendError(res, err, 'Unable to verify certificate right now.');
  }
});

// ---------- Admin Visibility & Certificate Revocation (Protected) ----------
webdevRouter.get('/admin/webdev/overview', csrfOriginGuard, requireAdmin, async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const data = await webdevRepository.getAdminOverview();
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Failed to load Web Development Course admin metrics.');
  }
});

webdevRouter.get('/admin/webdev/certificates', csrfOriginGuard, requireAdmin, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const data = await webdevRepository.listAdminCertificates(q);
    res.json({ success: true, data });
  } catch (err) {
    sendError(res, err, 'Failed to load issued certificates.');
  }
});

webdevRouter.patch(
  '/admin/webdev/certificates/:certificateId/revoke',
  csrfOriginGuard,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const schema = z.object({
        status: z.enum(['valid', 'revoked']).default('revoked'),
        reason: z.string().trim().max(255).optional(),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({ success: false, error: 'Invalid status update.' });
        return;
      }

      const updated = await webdevRepository.setCertificateStatus(
        req.params.certificateId,
        parsed.data.status,
        parsed.data.reason
      );

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: parsed.data.status === 'revoked' ? 'certificate_revoked' : 'certificate_restored',
        entityType: 'webdev_certificate',
        entityId: updated.certificateId,
        details: { status: updated.status },
        ipAddress: getClientIp(req),
      }).catch(() => {});

      res.json({ success: true, data: updated });
    } catch (err) {
      sendError(res, err, 'Unable to update certificate status.');
    }
  }
);

webdevRouter.patch(
  '/admin/webdev/certificates/:certificateId',
  csrfOriginGuard,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const schema = z.object({
        studentName: z.string().trim().min(2, 'Student name must be at least 2 characters.').max(120),
        syncEnrollmentName: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid student name.',
        });
        return;
      }

      const updated = await webdevRepository.updateCertificateStudentName(
        req.params.certificateId,
        parsed.data.studentName,
        parsed.data.syncEnrollmentName ?? true
      );

      await cmsRepository
        .logAdminActivity({
          adminId: req.adminUser!.id,
          adminEmail: req.adminUser!.email,
          action: 'certificate_name_updated',
          entityType: 'webdev_certificate',
          entityId: updated.certificateId,
          details: { studentName: updated.studentName },
          ipAddress: getClientIp(req),
        })
        .catch(() => {});

      res.json({ success: true, data: updated });
    } catch (err) {
      sendError(res, err, 'Unable to update certificate student name.');
    }
  }
);

webdevRouter.get(
  '/admin/webdev/enrollments',
  csrfOriginGuard,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const data = await webdevRepository.listAdminEnrollments(q);
      res.json({ success: true, data });
    } catch (err) {
      sendError(res, err, 'Failed to load registered students.');
    }
  }
);

webdevRouter.patch(
  '/admin/webdev/enrollments/:enrollmentId',
  csrfOriginGuard,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const enrollmentId = parseInt(req.params.enrollmentId, 10);
      if (!Number.isFinite(enrollmentId) || enrollmentId <= 0) {
        res.status(400).json({ success: false, error: 'Invalid enrollment ID.' });
        return;
      }
      const schema = z.object({
        fullName: z.string().trim().min(2, 'Full name is required (min 2 characters).').max(120),
        email: z.string().trim().email('Please enter a valid email address.').max(190).optional(),
        phone: z.string().trim().max(30).optional().or(z.literal('')),
        country: z.string().trim().min(2).max(100).optional(),
        state: z.string().trim().min(2).max(100).optional(),
        city: z.string().trim().min(2).max(100).optional(),
        collegeName: z.string().trim().max(160).optional().or(z.literal('')),
        syncCertificateName: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Please check the student details.',
        });
        return;
      }

      const updated = await webdevRepository.updateAdminEnrollment(enrollmentId, parsed.data);

      await cmsRepository
        .logAdminActivity({
          adminId: req.adminUser!.id,
          adminEmail: req.adminUser!.email,
          action: 'webdev_student_updated',
          entityType: 'webdev_enrollment',
          entityId: String(enrollmentId),
          details: {
            fullName: updated.fullName,
            updatedCertificateId: updated.updatedCertificateId,
          },
          ipAddress: getClientIp(req),
        })
        .catch(() => {});

      res.json({ success: true, data: updated });
    } catch (err) {
      sendError(res, err, 'Unable to update student details.');
    }
  }
);

webdevRouter.delete(
  '/admin/webdev/enrollments/:enrollmentId',
  csrfOriginGuard,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const enrollmentId = parseInt(req.params.enrollmentId, 10);
      if (!Number.isFinite(enrollmentId) || enrollmentId <= 0) {
        res.status(400).json({ success: false, error: 'Invalid enrollment ID.' });
        return;
      }

      const deleted = await webdevRepository.deleteAdminEnrollment(enrollmentId);

      await cmsRepository
        .logAdminActivity({
          adminId: req.adminUser!.id,
          adminEmail: req.adminUser!.email,
          action: 'webdev_student_deleted',
          entityType: 'webdev_enrollment',
          entityId: String(enrollmentId),
          details: {
            fullName: deleted.fullName,
            deletedCertificates: deleted.deletedCertificates,
          },
          ipAddress: getClientIp(req),
        })
        .catch(() => {});

      res.json({ success: true, data: deleted });
    } catch (err) {
      sendError(res, err, 'Unable to delete registered student.');
    }
  }
);
