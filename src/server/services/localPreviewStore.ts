import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import { LANGUAGES_DATA } from '../../data/languagesData';
import { LESSONS_DATA } from '../../data/lessonsData';
import { QUIZ_COURSES } from '../../data/quizData';
import {
  DEFAULT_FOOTER_CONTENT,
  DEFAULT_GAME_CONFIGS,
  DEFAULT_HOMEPAGE_CONTENT,
  DEFAULT_NAVIGATION_ITEMS,
  DEFAULT_SEO_OVERRIDES,
} from '../data/defaultCms';
import type {
  AdminActivityLogRecord,
  AdminUserRecord,
  AnnouncementRecord,
  CmsCourseRecord,
  CmsLessonRecord,
  CmsProjectSubmissionRecord,
  CmsQuizQuestionRecord,
  CmsQuizRecord,
  FooterContentRecord,
  GameConfigOverride,
  HomepageVersionRecord,
  NavigationItemRecord,
  SeoOverrideRecord,
  StudentRecord,
} from '../types/cms';

export interface LocalAdminAccount extends AdminUserRecord {
  passwordHash: string;
}

export interface LocalAdminSession {
  id: number;
  adminId: number;
  tokenHash: string;
  ipAddress: string | null;
  userAgent: string | null;
  expiresAt: string;
  createdAt: string;
}

export interface LocalQuizAttempt {
  id: number;
  quizId: string;
  userId: string | null;
  score: number;
  totalQuestions: number;
  correctCount: number;
  xpEarned: number;
  completedAt: string;
}

export interface LocalUserProgress {
  userId: string;
  lessonId: string;
  courseId: string;
  status: 'started' | 'completed';
  xpEarned: number;
  completedAt: string;
}

export interface LocalGameProfileRow {
  userId: string;
  displayName: string;
  xp: number;
  coins: number;
  level: number;
  unlockedLevel: number;
  gamesPlayed: number;
  gamesWon: number;
  weeklyXp: number;
  weekKey: string;
  bestScore: number;
  updatedAt: string;
}

export interface LocalContactMessage {
  id: number;
  name: string;
  email: string;
  topic: string;
  message: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  adminNotes: string;
  createdAt: string;
}

export interface LocalPreviewStoreData {
  admins: LocalAdminAccount[];
  sessions: LocalAdminSession[];
  homepageVersions: HomepageVersionRecord[];
  navigationItems: NavigationItemRecord[];
  footer: FooterContentRecord;
  courses: CmsCourseRecord[];
  lessons: CmsLessonRecord[];
  quizzes: CmsQuizRecord[];
  quizQuestions: CmsQuizQuestionRecord[];
  quizAttempts: LocalQuizAttempt[];
  students: StudentRecord[];
  userProgress: LocalUserProgress[];
  projects: CmsProjectSubmissionRecord[];
  gameProfiles: LocalGameProfileRow[];
  gameConfigs: GameConfigOverride[];
  announcements: AnnouncementRecord[];
  seoOverrides: SeoOverrideRecord[];
  siteSettings: Record<string, { value: string; category: string; isPublic: boolean }>;
  contactMessages: LocalContactMessage[];
  activityLogs: AdminActivityLogRecord[];
}

const STORE_DIR = path.join(process.cwd(), '.data');
const STORE_FILE = path.join(STORE_DIR, 'cms-preview-store.json');

function cleanEnv(val?: string): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function buildInitialStore(): LocalPreviewStoreData {
  const now = new Date().toISOString();

  const courses: CmsCourseRecord[] = LANGUAGES_DATA.map((lang, idx) => ({
    id: lang.id,
    slug: lang.id,
    name: lang.name,
    shortDesc: lang.shortDesc,
    description: lang.description,
    category: 'Programming',
    difficulty: lang.difficulty,
    thumbnailUrl: '',
    color: lang.color,
    badgeBg: lang.badgeBg,
    iconName: lang.iconName,
    lessonCount: lang.lessonCount,
    sortOrder: idx + 1,
    isPublished: true,
    isPopular: Boolean(lang.popular),
    videoEmbedUrl: lang.videoEmbedUrl || '',
  }));

  const lessons: CmsLessonRecord[] = LESSONS_DATA.map((l) => ({
    id: l.id,
    courseId: l.languageId,
    languageId: l.languageId,
    slug: l.slug,
    orderIndex: l.order,
    title: l.title,
    description: l.description,
    difficulty: l.difficulty,
    estimatedMinutes: l.estimatedMinutes,
    whatIsIt: l.whatIsIt,
    whyUseIt: l.whyUseIt,
    syntax: l.syntax,
    exampleCode: l.exampleCode,
    cssCode: l.cssCode || '',
    jsCode: l.jsCode || '',
    expectedOutput: l.expectedOutput,
    explanation: l.explanation,
    importantNotes: l.importantNotes || [],
    commonMistakes: l.commonMistakes || [],
    practice: (l.practice as unknown as Record<string, unknown>) || null,
    quiz: null,
    isPublished: true,
  }));

  const quizzes: CmsQuizRecord[] = [];
  const quizQuestions: CmsQuizQuestionRecord[] = [];
  for (const qc of QUIZ_COURSES) {
    const quizId = `quiz-${qc.id}`;
    quizzes.push({
      id: quizId,
      courseId: qc.id,
      lessonId: null,
      title: `${qc.name} Assessment`,
      slug: qc.id,
      description: qc.subtitle,
      difficulty: qc.difficulty,
      timeLimitSec: qc.secondsPerQuestion || 30,
      totalMarks: qc.questions.length,
      passingMarks: Math.ceil(qc.questions.length * 0.6),
      isPublished: true,
      questionCount: qc.questions.length,
    });
    qc.questions.forEach((q, idx) => {
      quizQuestions.push({
        id: q.id,
        quizId,
        questionText: q.question,
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
        marks: 1,
        sortOrder: idx + 1,
      });
    });
  }

  const navigationItems: NavigationItemRecord[] = DEFAULT_NAVIGATION_ITEMS.map((item, idx) => ({
    ...item,
    id: idx + 1,
  }));

  const admins: LocalAdminAccount[] = [];
  const envEmail = cleanEnv(process.env.ADMIN_EMAIL).toLowerCase();
  const envPass = cleanEnv(process.env.ADMIN_PASSWORD);
  if (envEmail && envPass && envPass.length >= 8) {
    admins.push({
      id: 1,
      email: envEmail,
      name: cleanEnv(process.env.ADMIN_NAME) || 'Platform Admin',
      passwordHash: bcrypt.hashSync(envPass, 10),
      role: 'super_admin',
      isActive: true,
      lastLoginAt: null,
      createdAt: now,
    });
  }

  return {
    admins,
    sessions: [],
    homepageVersions: [
      {
        id: 1,
        version: 1,
        status: 'published',
        content: DEFAULT_HOMEPAGE_CONTENT,
        notes: 'Initial production homepage configuration',
        createdBy: 'system',
        publishedBy: 'system',
        publishedAt: now,
        createdAt: now,
        updatedAt: now,
      },
    ],
    navigationItems,
    footer: DEFAULT_FOOTER_CONTENT,
    courses,
    lessons,
    quizzes,
    quizQuestions,
    quizAttempts: [],
    students: [],
    userProgress: [],
    projects: [],
    gameProfiles: [],
    gameConfigs: DEFAULT_GAME_CONFIGS,
    announcements: [],
    seoOverrides: DEFAULT_SEO_OVERRIDES,
    siteSettings: {
      site_name: { value: 'Codevaible', category: 'general', isPublic: true },
      maintenance_mode: { value: 'false', category: 'general', isPublic: true },
    },
    contactMessages: [],
    activityLogs: [],
  };
}

let memoryStore: LocalPreviewStoreData | null = null;

export function readLocalPreviewStore(): LocalPreviewStoreData {
  if (memoryStore) return memoryStore;
  try {
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as LocalPreviewStoreData;
      if (parsed && Array.isArray(parsed.courses) && Array.isArray(parsed.homepageVersions)) {
        // Sync env-configured admin if explicitly provided
        const envEmail = cleanEnv(process.env.ADMIN_EMAIL).toLowerCase();
        const envPass = cleanEnv(process.env.ADMIN_PASSWORD);
        let syncedEnv = false;
        if (envEmail && envPass && envPass.length >= 8) {
          const existing = parsed.admins.find((a) => a.email.toLowerCase() === envEmail);
          if (existing) {
            existing.passwordHash = bcrypt.hashSync(envPass, 10);
            existing.isActive = true;
            existing.role = 'super_admin';
          } else {
            parsed.admins.push({
              id: parsed.admins.reduce((m, a) => Math.max(m, a.id), 0) + 1,
              email: envEmail,
              name: cleanEnv(process.env.ADMIN_NAME) || 'Platform Admin',
              passwordHash: bcrypt.hashSync(envPass, 10),
              role: 'super_admin',
              isActive: true,
              lastLoginAt: null,
              createdAt: new Date().toISOString(),
            });
          }
          syncedEnv = true;
        } else if (envPass && envPass.length >= 8) {
          const activeAdmins = parsed.admins.filter((a) => a.isActive);
          if (activeAdmins.length === 1) {
            activeAdmins[0].passwordHash = bcrypt.hashSync(envPass, 10);
            syncedEnv = true;
          }
        }
        memoryStore = parsed;
        if (syncedEnv) {
          writeLocalPreviewStore(parsed);
        }
        return memoryStore;
      }
    }
  } catch {
    // Reinitialize cleanly on corrupt local cache
  }
  memoryStore = buildInitialStore();
  writeLocalPreviewStore(memoryStore);
  return memoryStore;
}

export function writeLocalPreviewStore(store: LocalPreviewStoreData): void {
  memoryStore = store;
  try {
    if (!fs.existsSync(STORE_DIR)) {
      fs.mkdirSync(STORE_DIR, { recursive: true });
    }
    fs.writeFileSync(STORE_FILE, JSON.stringify(store), 'utf-8');
  } catch {
    // Keep operating cleanly in memory if filesystem is read-only
  }
}
