import express from 'express';
import { z } from 'zod';
import { getDatabaseStatus } from '../config/database';
import { cmsRepository } from '../services/cmsRepository';
import {
  clearAdminSessionCookie,
  clearLoginRateLimit,
  extractAdminToken,
  generateRawSessionToken,
  getClientIp,
  hashSessionToken,
  loginRateLimiter,
  recordFailedLoginAttempt,
  requireAdmin,
  SESSION_TTL_MS,
  setAdminSessionCookie,
  type AuthenticatedRequest,
} from '../middleware/auth';

export const authRouter = express.Router();

const loginSchema = z.object({
  email: z.string().trim().email().max(190),
  password: z.string().min(1).max(200),
});

const setupSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(190),
  password: z.string().min(8).max(200),
});

// Check current admin session + whether one-time setup is required
authRouter.get('/admin/auth/status', async (req: express.Request, res: express.Response) => {
  try {
    const adminCount = await cmsRepository.countAdmins();
    const rawToken = extractAdminToken(req);
    let admin = null;
    if (rawToken) {
      admin = await cmsRepository.findAdminBySessionHash(hashSessionToken(rawToken));
    }
    res.json({
      success: true,
      authenticated: Boolean(admin),
      admin,
      needsInitialSetup: adminCount === 0,
      database: getDatabaseStatus(),
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: 'Failed to inspect admin auth status.' });
  }
});

// One-time atomic first-admin claim when no admin account exists yet
authRouter.post(
  '/admin/auth/setup',
  loginRateLimiter,
  async (req: express.Request, res: express.Response) => {
    try {
      const parsed = setupSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Valid name, email, and password (min 8 characters) are required.',
        });
      }

      const existingCount = await cmsRepository.countAdmins();
      if (existingCount > 0) {
        return res.status(403).json({
          success: false,
          error: 'Initial admin setup is already locked. Please sign in with your admin credentials.',
        });
      }

      const admin = await cmsRepository.createFirstAdminAtomic(parsed.data);
      const rawToken = generateRawSessionToken();
      const tokenHash = hashSessionToken(rawToken);

      await cmsRepository.createAdminSession({
        adminId: admin.id,
        tokenHash,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || null,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      });

      await cmsRepository.logAdminActivity({
        adminId: admin.id,
        adminEmail: admin.email,
        action: 'admin_initial_setup',
        entityType: 'admin_users',
        entityId: String(admin.id),
        ipAddress: getClientIp(req),
      });

      setAdminSessionCookie(req, res, rawToken);
      clearLoginRateLimit(req);

      return res.json({
        success: true,
        admin,
        token: rawToken,
      });
    } catch (err: any) {
      return res.status(400).json({
        success: false,
        error: err?.message || 'Unable to complete admin setup.',
      });
    }
  }
);

authRouter.post(
  '/admin/auth/login',
  loginRateLimiter,
  async (req: express.Request, res: express.Response) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Please enter a valid admin email and password.',
        });
      }

      const admin = await cmsRepository.verifyAdminCredentials(
        parsed.data.email,
        parsed.data.password
      );
      if (!admin) {
        recordFailedLoginAttempt(req);
        return res.status(401).json({
          success: false,
          error: 'Invalid admin email or password.',
        });
      }

      const rawToken = generateRawSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      await cmsRepository.createAdminSession({
        adminId: admin.id,
        tokenHash,
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'] || null,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      });

      await cmsRepository.logAdminActivity({
        adminId: admin.id,
        adminEmail: admin.email,
        action: 'admin_login',
        entityType: 'admin_sessions',
        ipAddress: getClientIp(req),
      });

      setAdminSessionCookie(req, res, rawToken);
      clearLoginRateLimit(req);

      return res.json({
        success: true,
        admin,
        token: rawToken,
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: 'Authentication service encountered an error.',
      });
    }
  }
);

authRouter.post(
  '/admin/auth/logout',
  requireAdmin,
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      if (req.adminSessionTokenHash) {
        await cmsRepository.deleteAdminSession(req.adminSessionTokenHash);
      }
      if (req.adminUser) {
        await cmsRepository.logAdminActivity({
          adminId: req.adminUser.id,
          adminEmail: req.adminUser.email,
          action: 'admin_logout',
          entityType: 'admin_sessions',
          ipAddress: getClientIp(req),
        });
      }
      clearAdminSessionCookie(req, res);
      return res.json({ success: true });
    } catch {
      clearAdminSessionCookie(req, res);
      return res.json({ success: true });
    }
  }
);

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(200),
  newPassword: z.string().min(8).max(200),
});

authRouter.post(
  '/admin/auth/change-password',
  requireAdmin,
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const parsed = changePasswordSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: 'Current password and a new password (min 8 characters) are required.',
        });
      }
      if (!req.adminUser) {
        return res.status(401).json({ success: false, error: 'Authentication required.' });
      }

      await cmsRepository.updateAdminPassword({
        adminId: req.adminUser.id,
        currentPassword: parsed.data.currentPassword,
        newPassword: parsed.data.newPassword,
        preserveSessionHash: req.adminSessionTokenHash || null,
      });

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser.id,
        adminEmail: req.adminUser.email,
        action: 'admin_password_changed',
        entityType: 'admin_users',
        entityId: String(req.adminUser.id),
        ipAddress: getClientIp(req),
      });

      return res.json({
        success: true,
        message: 'Admin password updated successfully.',
      });
    } catch (err: any) {
      const msg = String(err?.message || 'Could not update admin password.');
      const isBadCurrent = msg.toLowerCase().includes('incorrect');
      return res.status(isBadCurrent ? 400 : 500).json({
        success: false,
        error: msg,
      });
    }
  }
);

// -----------------------------------------------------------------------------
// STUDENT DUAL-PERSISTENCE SYNC ROUTES (Non-blocking mirror into MySQL)
// -----------------------------------------------------------------------------
const studentSyncSchema = z.object({
  id: z.string().min(1).max(128),
  firebaseUid: z.string().max(128).optional().nullable(),
  name: z.string().min(1).max(120),
  email: z.string().email().max(190),
  avatar: z.string().max(512).optional().nullable(),
  xp: z.number().int().min(0).optional(),
  coins: z.number().int().min(0).optional(),
  level: z.number().int().min(1).optional(),
  streak: z.number().int().min(0).optional(),
  lastActiveDate: z.string().max(32).optional().nullable(),
});

authRouter.post('/student/sync-profile', async (req: express.Request, res: express.Response) => {
  try {
    const parsed = studentSyncSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid student profile payload.' });
    }
    await cmsRepository.syncStudentProfile(parsed.data);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: 'Could not sync student profile.' });
  }
});

authRouter.post('/student/sync-progress', async (req: express.Request, res: express.Response) => {
  try {
    const schema = z.object({
      userId: z.string().min(1).max(128),
      lessonId: z.string().min(1).max(96),
      courseId: z.string().min(1).max(64),
      xpEarned: z.number().int().min(0).max(500).default(20),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid lesson progress payload.' });
    }
    await cmsRepository.syncLessonProgress(parsed.data);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: 'Could not sync lesson progress.' });
  }
});

authRouter.post('/student/sync-project', async (req: express.Request, res: express.Response) => {
  try {
    const schema = z.object({
      id: z.string().min(1).max(128),
      userId: z.string().max(128).nullable().default(null),
      authorName: z.string().max(120).optional(),
      authorEmail: z.string().max(190).optional(),
      title: z.string().min(1).max(200),
      description: z.string().max(2000).default(''),
      language: z.string().min(1).max(32),
      files: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          language: z.string(),
          content: z.string(),
          isEntry: z.boolean().optional(),
        })
      ),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid project payload.' });
    }
    await cmsRepository.syncStudentProject({
      ...parsed.data,
      userId: parsed.data.userId ?? null,
    });
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: 'Could not sync project.' });
  }
});

authRouter.post('/student/sync-quiz-attempt', async (req: express.Request, res: express.Response) => {
  try {
    const schema = z.object({
      quizId: z.string().min(1).max(64),
      userId: z.string().max(128).nullable().default(null),
      score: z.number().int().min(0).max(1000),
      totalQuestions: z.number().int().min(1).max(500),
      correctCount: z.number().int().min(0).max(500),
      xpEarned: z.number().int().min(0).max(1000).default(0),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid quiz attempt payload.' });
    }
    await cmsRepository.recordQuizAttempt(parsed.data);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: 'Could not record quiz attempt.' });
  }
});

authRouter.post('/public/contact', async (req: express.Request, res: express.Response) => {
  try {
    const schema = z.object({
      name: z.string().min(1).max(120),
      email: z.string().email().max(190),
      topic: z.string().min(1).max(120).default('General'),
      message: z.string().min(1).max(4000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ success: false, error: 'Invalid contact message.' });
    }
    await cmsRepository.createContactMessage(parsed.data);
    return res.json({ success: true });
  } catch {
    return res.status(500).json({ success: false, error: 'Could not store contact message.' });
  }
});
