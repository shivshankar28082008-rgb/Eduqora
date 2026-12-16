import { LanguageId, LanguageInfo, Lesson, PracticeChallenge } from '../types';
import { LANGUAGES_DATA } from '../data/languagesData';
import { LESSONS_DATA } from '../data/lessonsData';
import { storageService } from './storageService';
import { authService } from './authService';
import {
  getCachedCmsBootstrap,
  getCachedCmsLessons,
  hasCmsBootstrapLoaded,
  hasCmsLessonsLoaded,
  syncLessonProgressToServer,
} from './cmsService';
import type { CmsCourseRecord, CmsLessonRecord } from '../server/types/cms';

function mapCourseToLanguageInfo(
  course: CmsCourseRecord,
  liveLessons: Lesson[] | null
): LanguageInfo {
  const staticFallback = LANGUAGES_DATA.find((l) => l.id === course.id);
  const matchingLessonsCount = liveLessons
    ? liveLessons.filter((l) => l.languageId === course.id).length
    : 0;

  return {
    id: course.id as LanguageId,
    name: course.name,
    shortDesc: course.shortDesc,
    description: course.description,
    difficulty: course.difficulty,
    lessonCount:
      matchingLessonsCount > 0
        ? matchingLessonsCount
        : course.lessonCount || staticFallback?.lessonCount || 0,
    color: course.color || staticFallback?.color || '#4f46e5',
    badgeBg:
      course.badgeBg ||
      staticFallback?.badgeBg ||
      'bg-indigo-500/10 text-indigo-600 border-indigo-500/20',
    iconName: course.iconName || staticFallback?.iconName || 'Code',
    popular: course.isPopular,
    videoEmbedUrl: course.videoEmbedUrl || staticFallback?.videoEmbedUrl || '',
  };
}

function mapCmsLessonToLesson(item: CmsLessonRecord): Lesson {
  const staticFallback = LESSONS_DATA.find((l) => l.id === item.id);
  return {
    id: item.id,
    languageId: item.languageId as LanguageId,
    order: item.orderIndex,
    title: item.title,
    slug: item.slug,
    description: item.description,
    difficulty: item.difficulty,
    estimatedMinutes: item.estimatedMinutes,
    whatIsIt: item.whatIsIt,
    whyUseIt: item.whyUseIt,
    syntax: item.syntax,
    exampleCode: item.exampleCode,
    cssCode: item.cssCode || undefined,
    jsCode: item.jsCode || undefined,
    expectedOutput: item.expectedOutput,
    explanation: item.explanation,
    importantNotes: item.importantNotes || [],
    commonMistakes: item.commonMistakes || [],
    practice:
      (item.practice as unknown as PracticeChallenge | undefined) || staticFallback?.practice,
  };
}

function getActiveLessonsPool(): Lesson[] {
  const cmsLessons = getCachedCmsLessons();
  if (hasCmsLessonsLoaded() && cmsLessons) {
    return cmsLessons
      .filter((l) => l.isPublished)
      .map(mapCmsLessonToLesson)
      .sort((a, b) => a.order - b.order);
  }
  return LESSONS_DATA;
}

export const lessonService = {
  getLanguages(): LanguageInfo[] {
    const bootstrap = getCachedCmsBootstrap();
    const activeLessons = hasCmsLessonsLoaded() ? getActiveLessonsPool() : null;
    if (hasCmsBootstrapLoaded() && bootstrap?.courses) {
      return [...bootstrap.courses]
        .filter((c) => c.isPublished)
        .sort((a, b) => a.sortOrder - b.sortOrder)
        .map((c) => mapCourseToLanguageInfo(c, activeLessons));
    }
    return LANGUAGES_DATA;
  },

  getLanguageById(id: LanguageId | string): LanguageInfo | undefined {
    return this.getLanguages().find((l) => l.id === id);
  },

  getLessonsByLanguage(languageId: LanguageId | string): Lesson[] {
    return getActiveLessonsPool()
      .filter((l) => l.languageId === languageId)
      .sort((a, b) => a.order - b.order);
  },

  getLessonById(lessonId: string): Lesson | undefined {
    return getActiveLessonsPool().find((l) => l.id === lessonId);
  },

  getLessonBySlug(languageId: LanguageId, slug: string): Lesson | undefined {
    return getActiveLessonsPool().find((l) => l.languageId === languageId && l.slug === slug);
  },

  getNextLesson(currentLessonId: string): Lesson | null {
    const current = this.getLessonById(currentLessonId);
    if (!current) return null;
    const siblings = this.getLessonsByLanguage(current.languageId);
    const currentIndex = siblings.findIndex((l) => l.id === currentLessonId);
    if (currentIndex >= 0 && currentIndex < siblings.length - 1) {
      return siblings[currentIndex + 1];
    }
    return null;
  },

  getPrevLesson(currentLessonId: string): Lesson | null {
    const current = this.getLessonById(currentLessonId);
    if (!current) return null;
    const siblings = this.getLessonsByLanguage(current.languageId);
    const currentIndex = siblings.findIndex((l) => l.id === currentLessonId);
    if (currentIndex > 0) {
      return siblings[currentIndex - 1];
    }
    return null;
  },

  isLessonCompleted(lessonId: string): boolean {
    const progress = storageService.getProgress();
    return progress.completedLessons.includes(lessonId);
  },

  markLessonCompleted(lessonId: string): { completed: boolean; xpGained: number } {
    const progress = storageService.getProgress();
    const lesson = this.getLessonById(lessonId);
    if (!lesson) return { completed: false, xpGained: 0 };

    if (progress.completedLessons.includes(lessonId)) {
      return { completed: true, xpGained: 0 };
    }

    const updatedCompleted = [...progress.completedLessons, lessonId];

    // Calculate new language progress
    const langLessons = this.getLessonsByLanguage(lesson.languageId);
    const completedInLang = langLessons.filter((l) => updatedCompleted.includes(l.id)).length;
    const percentage = Math.min(
      100,
      Math.round((completedInLang / Math.max(1, langLessons.length)) * 100)
    );

    const updatedProgress = {
      ...progress,
      completedLessons: updatedCompleted,
      lastVisitedLesson: {
        languageId: lesson.languageId,
        lessonId: lesson.id,
        title: lesson.title,
      },
      languageProgress: {
        ...progress.languageProgress,
        [lesson.languageId]: percentage,
      },
    };
    storageService.saveProgress(updatedProgress);

    const xpGained = 20;
    authService.addXP(xpGained, `Completed ${lesson.title}`);
    authService.checkStreak();

    storageService.addActivity({
      type: 'lesson_completed',
      title: `Completed ${lesson.title}`,
      detail: `Mastered ${lesson.title} in ${lesson.languageId.toUpperCase()} curriculum.`,
      xpGained,
    });

    const currentUser = authService.getCurrentUser();
    if (currentUser?.id && currentUser.id !== 'usr_guest') {
      syncLessonProgressToServer({
        userId: currentUser.id,
        lessonId: lesson.id,
        courseId: lesson.languageId,
        xpEarned: xpGained,
      });
    }

    return { completed: true, xpGained };
  },

  getLanguageProgress(languageId: LanguageId | string): number {
    const progress = storageService.getProgress();
    const all = this.getLessonsByLanguage(languageId);
    if (all.length === 0) return 0;
    const done = all.filter((l) => progress.completedLessons.includes(l.id)).length;
    return Math.min(100, Math.round((done / all.length) * 100));
  },

  setLastVisited(languageId: LanguageId, lessonId: string, title: string): void {
    const progress = storageService.getProgress();
    storageService.saveProgress({
      ...progress,
      lastVisitedLesson: { languageId, lessonId, title },
    });
  },

  getLastVisited(): { languageId: LanguageId; lessonId: string; title: string } | null {
    const progress = storageService.getProgress();
    return progress.lastVisitedLesson || null;
  },
};
