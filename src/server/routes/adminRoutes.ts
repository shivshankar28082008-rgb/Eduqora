import express from 'express';
import { z } from 'zod';
import { getDatabaseStatus, testMysqlConnectionLive } from '../config/database';
import {
  csrfOriginGuard,
  getClientIp,
  requireAdmin,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { cmsRepository } from '../services/cmsRepository';
import { heroAdRepository } from '../services/heroAdRepository';
import {
  loadSnapshotFromDiskIfPresent,
  runNonDestructiveFirestoreMigration,
} from '../migrations/migrateFromFirestore';
import type { HomepageContentData } from '../types/cms';

export const adminRouter = express.Router();

// Protect every /api/admin/* route with CSRF origin validation & session verification
adminRouter.use('/admin', csrfOriginGuard, requireAdmin);

// -----------------------------------------------------------------------------
// A. OVERVIEW, LOGS, DB STATUS & NON-DESTRUCTIVE FIRESTORE MIGRATION
// -----------------------------------------------------------------------------
adminRouter.get('/admin/overview', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const overview = await cmsRepository.getOverviewStats();
    return res.json({ success: true, data: overview });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: 'Failed to load admin overview.' });
  }
});

adminRouter.get('/admin/logs', async (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const limit = parseInt(String(req.query.limit || '50'), 10) || 50;
    const logs = await cmsRepository.listAdminActivityLogs(limit);
    return res.json({ success: true, items: logs });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load activity logs.' });
  }
});

adminRouter.post('/admin/database/test', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const testResult = await testMysqlConnectionLive();
    return res.json({
      success: true,
      status: getDatabaseStatus(),
      testResult,
    });
  } catch {
    return res.status(500).json({ success: false, error: 'Database connectivity check failed.' });
  }
});

adminRouter.post(
  '/admin/migration/firestore',
  requireRole(['super_admin']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      let snapshot = req.body?.snapshot;
      if (!snapshot && typeof req.body?.snapshotPath === 'string' && req.body.snapshotPath.trim()) {
        snapshot = loadSnapshotFromDiskIfPresent(req.body.snapshotPath.trim());
      }
      if (!snapshot || typeof snapshot !== 'object') {
        return res.status(400).json({
          success: false,
          error:
            'Provide a valid Firestore export JSON object (`snapshot`) or workspace path (`snapshotPath`).',
        });
      }

      const report = await runNonDestructiveFirestoreMigration(snapshot);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser?.id || null,
        adminEmail: req.adminUser?.email || 'admin',
        action: 'firestore_to_mysql_migration',
        entityType: 'migration',
        details: report as unknown as Record<string, unknown>,
        ipAddress: getClientIp(req),
      });

      return res.json({ success: true, report });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'Migration failed.',
      });
    }
  }
);

// -----------------------------------------------------------------------------
// B. HOMEPAGE CMS (DRAFT / PREVIEW / PUBLISH / UNPUBLISH / RESTORE)
// -----------------------------------------------------------------------------
adminRouter.get('/admin/homepage', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const [published, versions] = await Promise.all([
      cmsRepository.getPublishedHomepage(),
      cmsRepository.listHomepageVersions(),
    ]);
    return res.json({ success: true, published, versions });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load homepage versions.' });
  }
});

adminRouter.post(
  '/admin/homepage/draft',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const content = req.body?.content as HomepageContentData | undefined;
      if (!content || !content.hero || !content.hero.headingPrefix) {
        return res.status(400).json({ success: false, error: 'Valid homepage content payload is required.' });
      }
      const notes = String(req.body?.notes || 'Saved draft from Admin CMS').slice(0, 250);
      const saved = await cmsRepository.saveHomepageDraft({
        content,
        notes,
        adminEmail: req.adminUser!.email,
      });

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'homepage_save_draft',
        entityType: 'homepage_content',
        entityId: String(saved.id),
        details: { version: saved.version, notes },
        ipAddress: getClientIp(req),
      });

      return res.json({ success: true, version: saved });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'Failed to save draft.' });
    }
  }
);

adminRouter.post(
  '/admin/homepage/publish',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const versionId = req.body?.versionId ? Number(req.body.versionId) : undefined;
      const content = req.body?.content as HomepageContentData | undefined;
      const notes = req.body?.notes ? String(req.body.notes).slice(0, 250) : undefined;
      const published = await cmsRepository.publishHomepageVersion({
        versionId,
        content,
        notes,
        adminEmail: req.adminUser!.email,
      });

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'homepage_publish',
        entityType: 'homepage_content',
        entityId: String(published.id),
        details: { version: published.version },
        ipAddress: getClientIp(req),
      });

      return res.json({ success: true, version: published });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Publish failed.' });
    }
  }
);

adminRouter.post(
  '/admin/homepage/unpublish',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      await cmsRepository.unpublishHomepage();
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'homepage_unpublish',
        entityType: 'homepage_content',
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to unpublish homepage override.' });
    }
  }
);

adminRouter.post(
  '/admin/homepage/restore',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const versionId = Number(req.body?.versionId);
      if (!Number.isFinite(versionId)) {
        return res.status(400).json({ success: false, error: 'Valid versionId is required.' });
      }
      const restored = await cmsRepository.restoreHomepageVersion(versionId, req.adminUser!.email);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'homepage_restore_version',
        entityType: 'homepage_content',
        entityId: String(restored.id),
        details: { restoredFromId: versionId, newDraftVersion: restored.version },
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, version: restored });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'Failed to restore version.' });
    }
  }
);

// -----------------------------------------------------------------------------
// C. NAVIGATION & FOOTER MANAGER
// -----------------------------------------------------------------------------
adminRouter.get('/admin/navigation', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await cmsRepository.listNavigationItems(false);
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load navigation items.' });
  }
});

const navItemSchema = z.object({
  id: z.number().int().positive().optional(),
  location: z.enum(['navbar', 'footer_learn', 'footer_tools', 'footer_company', 'footer_legal']),
  label: z.string().min(1).max(120),
  href: z.string().min(1).max(255),
  icon: z.string().max(60).optional(),
  highlight: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  isEnabled: z.boolean().optional(),
  isExternal: z.boolean().optional(),
});

adminRouter.post(
  '/admin/navigation',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const parsed = navItemSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid navigation item.' });
      }
      const href = parsed.data.href.trim();
      if (!href.startsWith('#/') && !href.startsWith('/') && !href.startsWith('https://')) {
        return res.status(400).json({
          success: false,
          error: 'Link destination must start with "#/", "/", or "https://".',
        });
      }
      const saved = await cmsRepository.upsertNavigationItem({ ...parsed.data, href });
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: parsed.data.id ? 'navigation_update' : 'navigation_create',
        entityType: 'navigation_items',
        entityId: String(saved.id),
        details: { label: saved.label, href: saved.href, location: saved.location },
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, item: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save navigation item.' });
    }
  }
);

adminRouter.put(
  '/admin/navigation/reorder',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds.map((v: any) => Number(v)).filter((n: number) => Number.isFinite(n))
        : [];
      await cmsRepository.reorderNavigationItems(orderedIds);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to reorder navigation items.' });
    }
  }
);

adminRouter.delete(
  '/admin/navigation/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      await cmsRepository.deleteNavigationItem(id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'navigation_delete',
        entityType: 'navigation_items',
        entityId: String(id),
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete navigation item.' });
    }
  }
);

adminRouter.get('/admin/footer', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const footer = await cmsRepository.getFooterContent();
    return res.json({ success: true, footer });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load footer content.' });
  }
});

adminRouter.put(
  '/admin/footer',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        brandTagline: z.string().min(1).max(1000),
        editionBadge: z.string().max(120),
        mottoText: z.string().max(160),
        copyrightText: z.string().min(1).max(255),
        supportEmail: z.string().email().max(190),
        legalNote: z.string().max(255),
        socialLinks: z.array(z.object({ label: z.string(), href: z.string() })).default([]),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid footer content payload.' });
      }
      const updated = await cmsRepository.updateFooterContent(parsed.data);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'footer_update',
        entityType: 'footer_content',
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, footer: updated });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to update footer.' });
    }
  }
);

// -----------------------------------------------------------------------------
// D. COURSE MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/admin/courses', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await cmsRepository.listCourses(false);
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load courses.' });
  }
});

adminRouter.post(
  '/admin/courses',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        id: z.string().min(1).max(64),
        slug: z.string().min(1).max(80).optional(),
        name: z.string().min(1).max(120),
        shortDesc: z.string().min(1).max(255),
        description: z.string().min(1).max(4000),
        category: z.string().max(80).default('Programming'),
        difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
        thumbnailUrl: z.string().max(512).default(''),
        color: z.string().max(32).default('#4f46e5'),
        badgeBg: z.string().max(190).default(''),
        iconName: z.string().max(60).default('Code'),
        lessonCount: z.number().int().min(0).default(0),
        sortOrder: z.number().int().default(1),
        isPublished: z.boolean().default(true),
        isPopular: z.boolean().default(false),
        videoEmbedUrl: z.string().max(512).default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid course fields.' });
      }
      const saved = await cmsRepository.upsertCourse({
        ...parsed.data,
        slug: parsed.data.slug || parsed.data.id,
      });
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'course_upsert',
        entityType: 'courses',
        entityId: saved.id,
        details: { name: saved.name, isPublished: saved.isPublished },
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, item: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save course.' });
    }
  }
);

adminRouter.put(
  '/admin/courses/reorder',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds.map(String)
        : [];
      await cmsRepository.reorderCourses(orderedIds);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to reorder courses.' });
    }
  }
);

adminRouter.delete(
  '/admin/courses/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      await cmsRepository.deleteCourse(req.params.id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'course_delete',
        entityType: 'courses',
        entityId: req.params.id,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete course.' });
    }
  }
);

// -----------------------------------------------------------------------------
// E. LESSON MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/admin/lessons', async (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const items = await cmsRepository.listLessons({ courseId, onlyPublished: false });
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load lessons.' });
  }
});

adminRouter.post(
  '/admin/lessons',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        id: z.string().min(1).max(96),
        courseId: z.string().min(1).max(64),
        languageId: z.string().min(1).max(32),
        slug: z.string().min(1).max(120),
        orderIndex: z.number().int().min(1).default(1),
        title: z.string().min(1).max(190),
        description: z.string().min(1).max(4000),
        difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
        estimatedMinutes: z.number().int().min(1).max(300).default(10),
        whatIsIt: z.string().default(''),
        whyUseIt: z.string().default(''),
        syntax: z.string().default(''),
        exampleCode: z.string().default(''),
        cssCode: z.string().default(''),
        jsCode: z.string().default(''),
        expectedOutput: z.string().default(''),
        explanation: z.string().default(''),
        importantNotes: z.array(z.string()).default([]),
        commonMistakes: z.array(z.string()).default([]),
        practice: z.record(z.string(), z.unknown()).nullable().default(null),
        quiz: z.record(z.string(), z.unknown()).nullable().default(null),
        isPublished: z.boolean().default(true),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid lesson payload.' });
      }
      const saved = await cmsRepository.upsertLesson(parsed.data);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'lesson_upsert',
        entityType: 'lessons',
        entityId: saved.id,
        details: { title: saved.title, languageId: saved.languageId, isPublished: saved.isPublished },
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, item: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save lesson.' });
    }
  }
);

adminRouter.put(
  '/admin/lessons/reorder',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const orderedIds = Array.isArray(req.body?.orderedIds)
        ? req.body.orderedIds.map(String)
        : [];
      await cmsRepository.reorderLessons(orderedIds);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to reorder lessons.' });
    }
  }
);

adminRouter.delete(
  '/admin/lessons/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      await cmsRepository.deleteLesson(req.params.id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'lesson_delete',
        entityType: 'lessons',
        entityId: req.params.id,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete lesson.' });
    }
  }
);

// -----------------------------------------------------------------------------
// F. QUIZ MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/admin/quizzes', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await cmsRepository.listQuizzes(false);
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load quizzes.' });
  }
});

adminRouter.post(
  '/admin/quizzes',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        id: z.string().min(1).max(64),
        courseId: z.string().min(1).max(64),
        lessonId: z.string().max(96).nullable().default(null),
        title: z.string().min(1).max(190),
        slug: z.string().min(1).max(120),
        description: z.string().default(''),
        difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
        timeLimitSec: z.number().int().min(5).max(600).default(30),
        totalMarks: z.number().int().min(1).max(5000).default(100),
        passingMarks: z.number().int().min(0).max(5000).default(60),
        isPublished: z.boolean().default(true),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid quiz payload.' });
      }
      const saved = await cmsRepository.upsertQuiz(parsed.data);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'quiz_upsert',
        entityType: 'quizzes',
        entityId: saved.id,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, item: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save quiz.' });
    }
  }
);

adminRouter.delete(
  '/admin/quizzes/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      await cmsRepository.deleteQuiz(req.params.id);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete quiz.' });
    }
  }
);

adminRouter.get(
  '/admin/quizzes/:quizId/questions',
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const items = await cmsRepository.listQuizQuestions(req.params.quizId);
      return res.json({ success: true, items });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to load questions.' });
    }
  }
);

adminRouter.post(
  '/admin/quizzes/:quizId/questions',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        id: z.string().min(1).max(96),
        questionText: z.string().min(1).max(2000),
        options: z.array(z.string().min(1)).min(2).max(6),
        correctIndex: z.number().int().min(0).max(5),
        explanation: z.string().default(''),
        marks: z.number().int().min(1).max(100).default(1),
        sortOrder: z.number().int().min(0).default(0),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success || parsed.data.correctIndex >= parsed.data.options.length) {
        return res.status(400).json({ success: false, error: 'Invalid question payload.' });
      }
      const saved = await cmsRepository.upsertQuizQuestion({
        ...parsed.data,
        quizId: req.params.quizId,
      });
      return res.json({ success: true, item: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save question.' });
    }
  }
);

adminRouter.delete(
  '/admin/quiz-questions/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      await cmsRepository.deleteQuizQuestion(req.params.id);
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete question.' });
    }
  }
);

// -----------------------------------------------------------------------------
// G. STUDENT MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/admin/students', async (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';
    const page = parseInt(String(req.query.page || '1'), 10) || 1;
    const limit = parseInt(String(req.query.limit || '20'), 10) || 20;
    const result = await cmsRepository.listStudents({ search, status, page, limit });
    return res.json({ success: true, ...result, page, limit });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load students.' });
  }
});

adminRouter.get('/admin/students/:id', async (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const detail = await cmsRepository.getStudentDetail(req.params.id);
    if (!detail) {
      return res.status(404).json({ success: false, error: 'Student not found.' });
    }
    return res.json({ success: true, data: detail });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load student profile.' });
  }
});

adminRouter.patch(
  '/admin/students/:id/status',
  requireRole(['super_admin', 'moderator']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        status: z.enum(['active', 'deactivated', 'restricted']),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid account status.' });
      }
      await cmsRepository.updateStudentStatus(req.params.id, parsed.data.status);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'student_status_change',
        entityType: 'users',
        entityId: req.params.id,
        details: { status: parsed.data.status },
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to update student status.' });
    }
  }
);

// -----------------------------------------------------------------------------
// H. PROJECTS MODERATION
// -----------------------------------------------------------------------------
adminRouter.get('/admin/projects', async (req: AuthenticatedRequest, res: express.Response) => {
  try {
    const search = typeof req.query.search === 'string' ? req.query.search : '';
    const moderationStatus =
      typeof req.query.moderationStatus === 'string' ? req.query.moderationStatus : '';
    const items = await cmsRepository.listProjects({ search, moderationStatus });
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load projects.' });
  }
});

adminRouter.patch(
  '/admin/projects/:id/moderate',
  requireRole(['super_admin', 'moderator', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        moderationStatus: z.enum(['pending', 'approved', 'rejected']),
        isFeatured: z.boolean().default(false),
        status: z.enum(['draft', 'published', 'archived', 'removed']).optional(),
        reviewerNotes: z.string().max(500).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid moderation payload.' });
      }
      await cmsRepository.moderateProject({
        projectId: req.params.id,
        moderationStatus: parsed.data.moderationStatus,
        isFeatured: parsed.data.isFeatured,
        status: parsed.data.status,
        reviewerId: req.adminUser!.id,
        reviewerNotes: parsed.data.reviewerNotes,
      });
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'project_moderate',
        entityType: 'projects',
        entityId: req.params.id,
        details: parsed.data,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to moderate project.' });
    }
  }
);

adminRouter.delete(
  '/admin/projects/:id',
  requireRole(['super_admin', 'moderator']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      await cmsRepository.deleteProject(req.params.id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'project_delete',
        entityType: 'projects',
        entityId: req.params.id,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete project.' });
    }
  }
);

// -----------------------------------------------------------------------------
// I. GAME ZONE MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get('/admin/games', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const [configs, leaderboard] = await Promise.all([
      cmsRepository.getGameConfigs(),
      cmsRepository.getGameLeaderboard(30),
    ]);
    return res.json({ success: true, configs, leaderboard });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load Game Zone config.' });
  }
});

adminRouter.put(
  '/admin/games',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.array(
        z.object({
          gameId: z.string().min(1),
          title: z.string().min(1).max(120),
          subtitle: z.string().max(255),
          difficulty: z.enum(['Beginner', 'Intermediate', 'Advanced']),
          xpMultiplier: z.number().min(0.5).max(5),
          coinMultiplier: z.number().min(0.5).max(5),
          isEnabled: z.boolean(),
          dailyChallengeTitle: z.string().max(160),
          dailyBonusXp: z.number().int().min(0).max(500),
          dailyBonusCoins: z.number().int().min(0).max(200),
        })
      );
      const parsed = schema.safeParse(req.body?.configs);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid Game Zone config.' });
      }
      const saved = await cmsRepository.saveGameConfigs(parsed.data, req.adminUser!.email);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'game_zone_config_update',
        entityType: 'site_settings',
        entityId: 'game_zone_configs',
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, configs: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save Game Zone config.' });
    }
  }
);

// -----------------------------------------------------------------------------
// J. ANNOUNCEMENTS MANAGER
// -----------------------------------------------------------------------------
adminRouter.get('/admin/announcements', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await cmsRepository.listAnnouncements();
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load announcements.' });
  }
});

adminRouter.post(
  '/admin/announcements',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        id: z.number().int().positive().optional(),
        title: z.string().min(1).max(180),
        message: z.string().min(1).max(2000),
        badgeText: z.string().max(60).default('Update'),
        ctaLabel: z.string().max(80).default(''),
        ctaUrl: z.string().max(255).default(''),
        placement: z.enum(['homepage', 'dashboard', 'both']).default('both'),
        status: z.enum(['draft', 'scheduled', 'published', 'unpublished']).default('draft'),
        scheduledAt: z.string().nullable().default(null),
        expiresAt: z.string().nullable().default(null),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid announcement payload.' });
      }
      const saved = await cmsRepository.upsertAnnouncement(parsed.data, req.adminUser!.email);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'announcement_upsert',
        entityType: 'announcements',
        entityId: String(saved.id),
        details: { title: saved.title, status: saved.status },
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, item: saved });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save announcement.' });
    }
  }
);

adminRouter.delete(
  '/admin/announcements/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid announcement ID.' });
      }
      await cmsRepository.deleteAnnouncement(id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'announcement_delete',
        entityType: 'announcements',
        entityId: String(id),
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete announcement.' });
    }
  }
);

// -----------------------------------------------------------------------------
// K. SEO MANAGER, SITE SETTINGS & CONTACT MESSAGES
// -----------------------------------------------------------------------------
adminRouter.get('/admin/seo', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await cmsRepository.getSeoOverrides();
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load SEO settings.' });
  }
});

adminRouter.post(
  '/admin/seo',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        routeKey: z.string().min(1).max(120),
        title: z.string().min(1).max(180),
        description: z.string().min(1).max(500),
        keywords: z.string().max(400).default(''),
        ogTitle: z.string().max(180).default(''),
        ogDescription: z.string().max(500).default(''),
        socialImage: z.string().max(512).default(''),
        canonicalUrl: z.string().max(512).default(''),
        noindex: z.boolean().default(false),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid SEO entry.' });
      }
      const items = await cmsRepository.upsertSeoOverride(parsed.data, req.adminUser!.email);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'seo_upsert',
        entityType: 'site_settings',
        entityId: parsed.data.routeKey,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true, items });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save SEO override.' });
    }
  }
);

adminRouter.delete(
  '/admin/seo',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const routeKey = String(req.query.routeKey || '');
      if (!routeKey) {
        return res.status(400).json({ success: false, error: 'routeKey is required.' });
      }
      const items = await cmsRepository.deleteSeoOverride(routeKey, req.adminUser!.email);
      return res.json({ success: true, items });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete SEO override.' });
    }
  }
);

adminRouter.get('/admin/settings', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const settings = await cmsRepository.getSiteSettings(false);
    return res.json({ success: true, settings });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load site settings.' });
  }
});

adminRouter.post(
  '/admin/settings',
  requireRole(['super_admin']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        key: z.string().min(1).max(120),
        value: z.string().max(10000),
        category: z.string().max(60).default('general'),
        isPublic: z.boolean().default(false),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid site setting.' });
      }
      await cmsRepository.upsertSiteSetting(
        parsed.data.key,
        parsed.data.value,
        parsed.data.category,
        parsed.data.isPublic,
        req.adminUser!.email
      );
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'site_setting_update',
        entityType: 'site_settings',
        entityId: parsed.data.key,
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to save site setting.' });
    }
  }
);

adminRouter.get('/admin/messages', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await cmsRepository.listContactMessages();
    return res.json({ success: true, items });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load contact messages.' });
  }
});

adminRouter.patch(
  '/admin/messages/:id',
  requireRole(['super_admin', 'moderator', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid message ID.' });
      }
      const schema = z.object({
        status: z.enum(['new', 'read', 'replied', 'archived']),
        adminNotes: z.string().max(2000).default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ success: false, error: 'Invalid message update.' });
      }
      await cmsRepository.updateContactMessageStatus(
        id,
        parsed.data.status,
        parsed.data.adminNotes
      );
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to update message.' });
    }
  }
);

adminRouter.delete(
  '/admin/messages/:id',
  requireRole(['super_admin', 'moderator', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid message ID.' });
      }
      await cmsRepository.deleteContactMessage(id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'contact_message_delete',
        entityType: 'contact_messages',
        entityId: String(id),
        ipAddress: getClientIp(req),
      });
      return res.json({ success: true });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to delete message.' });
    }
  }
);

// -----------------------------------------------------------------------------
// SUPER ADMIN: ADMIN ACCOUNT MANAGEMENT
// -----------------------------------------------------------------------------
adminRouter.get(
  '/admin/accounts',
  requireRole(['super_admin']),
  async (_req: AuthenticatedRequest, res: express.Response) => {
    try {
      const accounts = await cmsRepository.listAdminAccounts();
      return res.json({ success: true, data: accounts });
    } catch {
      return res.status(500).json({ success: false, error: 'Failed to load admin accounts.' });
    }
  }
);

adminRouter.post(
  '/admin/accounts',
  requireRole(['super_admin']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const schema = z.object({
        name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(120),
        email: z.string().trim().email('Please enter a valid email address.').max(190),
        password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
        role: z.enum(['super_admin', 'editor', 'moderator']).default('editor'),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Please check all required fields.',
        });
      }

      const created = await cmsRepository.createAdminAccount(parsed.data);

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'admin_account_created',
        entityType: 'admin_users',
        entityId: String(created.id),
        details: { email: created.email, role: created.role },
        ipAddress: getClientIp(req),
      }).catch(() => {});

      return res.status(201).json({ success: true, data: created });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Unable to create admin account.',
      });
    }
  }
);

adminRouter.patch(
  '/admin/accounts/:id',
  requireRole(['super_admin']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const targetAdminId = parseInt(req.params.id, 10);
      if (!Number.isFinite(targetAdminId) || targetAdminId <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid admin account ID.' });
      }
      const schema = z.object({
        name: z.string().trim().min(2).max(120).optional(),
        role: z.enum(['super_admin', 'editor', 'moderator']).optional(),
        isActive: z.boolean().optional(),
        newPassword: z.string().min(8).max(128).optional().or(z.literal('')),
      });
      const parsed = schema.safeParse(req.body || {});
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid admin update.',
        });
      }

      const updated = await cmsRepository.updateAdminAccount({
        targetAdminId,
        actorAdminId: req.adminUser!.id,
        name: parsed.data.name,
        role: parsed.data.role,
        isActive: parsed.data.isActive,
        newPassword: parsed.data.newPassword || undefined,
      });

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'admin_account_updated',
        entityType: 'admin_users',
        entityId: String(updated.id),
        details: { role: updated.role, isActive: updated.isActive, passwordReset: Boolean(parsed.data.newPassword) },
        ipAddress: getClientIp(req),
      }).catch(() => {});

      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Unable to update admin account.',
      });
    }
  }
);

adminRouter.delete(
  '/admin/accounts/:id',
  requireRole(['super_admin']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const targetAdminId = parseInt(req.params.id, 10);
      if (!Number.isFinite(targetAdminId) || targetAdminId <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid admin account ID.' });
      }

      const deleted = await cmsRepository.deleteAdminAccount({
        targetAdminId,
        actorAdminId: req.adminUser!.id,
      });

      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'admin_account_deleted',
        entityType: 'admin_users',
        entityId: String(deleted.id),
        details: { email: deleted.email },
        ipAddress: getClientIp(req),
      }).catch(() => {});

      return res.json({ success: true, data: deleted });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Unable to delete admin account.',
      });
    }
  }
);

// -----------------------------------------------------------------------------
// HERO COURSE AD BANNERS (LEFT SIDE OF HOMEPAGE HERO)
// -----------------------------------------------------------------------------
const createHeroAdSchema = z.object({
  title: z.string().trim().max(120).optional().default(''),
  altText: z.string().trim().max(180).optional().default(''),
  targetUrl: z.string().trim().max(255).optional().default('#/courses'),
  imageDataUrl: z.string().min(30, 'Please upload a course ad image.'),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().min(-999).max(999).optional().default(0),
});

const updateHeroAdSchema = z.object({
  title: z.string().trim().max(120).optional(),
  altText: z.string().trim().max(180).optional(),
  targetUrl: z.string().trim().max(255).optional(),
  imageDataUrl: z.string().min(30).optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().min(-999).max(999).optional(),
});

adminRouter.get('/admin/hero-ads', async (_req: AuthenticatedRequest, res: express.Response) => {
  try {
    const items = await heroAdRepository.listBanners(false);
    return res.json({ success: true, items });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to load course ad banners.',
    });
  }
});

adminRouter.post(
  '/admin/hero-ads',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const parsed = createHeroAdSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid ad banner data.',
        });
      }
      const created = await heroAdRepository.createBanner(parsed.data);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'hero_ad_created',
        entityType: 'site_settings',
        entityId: String(created.id),
        details: { title: created.title, targetUrl: created.targetUrl, isActive: created.isActive },
        ipAddress: getClientIp(req),
      }).catch(() => {});
      return res.status(201).json({ success: true, data: created });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Failed to upload course ad banner.',
      });
    }
  }
);

adminRouter.patch(
  '/admin/hero-ads/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid ad banner ID.' });
      }
      const parsed = updateHeroAdSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          success: false,
          error: parsed.error.issues[0]?.message || 'Invalid update payload.',
        });
      }
      const updated = await heroAdRepository.updateBanner(id, parsed.data);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'hero_ad_updated',
        entityType: 'site_settings',
        entityId: String(updated.id),
        details: { title: updated.title, isActive: updated.isActive, targetUrl: updated.targetUrl },
        ipAddress: getClientIp(req),
      }).catch(() => {});
      return res.json({ success: true, data: updated });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Failed to update course ad banner.',
      });
    }
  }
);

adminRouter.delete(
  '/admin/hero-ads/:id',
  requireRole(['super_admin', 'editor']),
  async (req: AuthenticatedRequest, res: express.Response) => {
    try {
      const id = parseInt(req.params.id, 10);
      if (!Number.isFinite(id) || id <= 0) {
        return res.status(400).json({ success: false, error: 'Invalid ad banner ID.' });
      }
      await heroAdRepository.deleteBanner(id);
      await cmsRepository.logAdminActivity({
        adminId: req.adminUser!.id,
        adminEmail: req.adminUser!.email,
        action: 'hero_ad_deleted',
        entityType: 'site_settings',
        entityId: String(id),
        details: {},
        ipAddress: getClientIp(req),
      }).catch(() => {});
      return res.json({ success: true });
    } catch (err: any) {
      const status = Number(err?.statusCode) || 500;
      return res.status(status).json({
        success: false,
        error: err?.message || 'Failed to delete course ad banner.',
      });
    }
  }
);
