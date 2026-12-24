import express from 'express';
import { extractAdminToken, hashSessionToken } from '../middleware/auth';
import { cmsRepository } from '../services/cmsRepository';
import { heroAdRepository } from '../services/heroAdRepository';

export const cmsPublicRouter = express.Router();

cmsPublicRouter.get('/cms/bootstrap', async (req: express.Request, res: express.Response) => {
  try {
    let previewVersionId: number | undefined;
    const rawPreview = req.query.previewVersion;
    if (typeof rawPreview === 'string' && rawPreview.trim()) {
      const token = extractAdminToken(req);
      if (token) {
        const admin = await cmsRepository.findAdminBySessionHash(hashSessionToken(token));
        if (admin && admin.isActive) {
          const parsedId = parseInt(rawPreview, 10);
          if (Number.isFinite(parsedId)) {
            previewVersionId = parsedId;
          }
        }
      }
    }

    const data = await cmsRepository.getPublicBootstrap(previewVersionId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, data });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: 'Unable to load CMS configuration.',
    });
  }
});

cmsPublicRouter.get('/cms/courses', async (_req: express.Request, res: express.Response) => {
  try {
    const courses = await cmsRepository.listCourses(true);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, items: courses });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load courses.' });
  }
});

cmsPublicRouter.get('/cms/lessons', async (req: express.Request, res: express.Response) => {
  try {
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId.trim() : undefined;
    const lessons = await cmsRepository.listLessons({ courseId, onlyPublished: true });
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, items: lessons });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load lessons.' });
  }
});

cmsPublicRouter.get('/cms/quizzes', async (_req: express.Request, res: express.Response) => {
  try {
    const quizzes = await cmsRepository.listQuizzes(true);
    return res.json({ success: true, items: quizzes });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load quizzes.' });
  }
});

cmsPublicRouter.get('/cms/quizzes/:quizId/questions', async (req: express.Request, res: express.Response) => {
  try {
    const questions = await cmsRepository.listQuizQuestions(req.params.quizId);
    return res.json({ success: true, items: questions });
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to load quiz questions.' });
  }
});

// Public homepage hero course ad banners
cmsPublicRouter.get('/public/hero-ads', async (_req: express.Request, res: express.Response) => {
  try {
    const items = await heroAdRepository.listBanners(true);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ success: true, items });
  } catch {
    return res.json({ success: true, items: [] });
  }
});

cmsPublicRouter.get('/public/hero-ads/:id/image', async (req: express.Request, res: express.Response) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (!Number.isFinite(id) || id <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid banner ID.' });
    }
    const img = await heroAdRepository.getBannerImage(id);
    if (!img) {
      return res.status(404).json({ success: false, error: 'Banner image not found.' });
    }
    res.setHeader('Content-Type', img.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Content-Length', String(img.data.length));
    return res.end(img.data);
  } catch {
    return res.status(500).json({ success: false, error: 'Failed to serve banner image.' });
  }
});
