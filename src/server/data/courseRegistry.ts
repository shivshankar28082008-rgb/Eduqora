/**
 * Authoritative server-side registry for all Codevaible official certificate courses.
 * Pricing, exam question splits, certificate prefixes, and duration labels live strictly
 * on the backend so clients can never tamper with exam fees or course metadata.
 */

import {
  WEBDEV_COURSE,
  WEBDEV_COURSE_ID,
  WEBDEV_EXAM_CONFIG,
  WEBDEV_MODULES,
  WEBDEV_NOTES,
  WEBDEV_QUESTIONS,
} from './webdevCourseData';
import {
  JAVA_COURSE,
  JAVA_COURSE_ID,
  JAVA_EXAM_CONFIG,
  JAVA_MODULES,
  JAVA_NOTES,
  JAVA_QUESTIONS,
} from './javaCourseData';

export interface CourseModuleBlueprint {
  slug: string;
  label: string;
  examCount: number;
}

export interface GenericCourseSeed {
  id: string;
  slug: string;
  title: string;
  description: string;
  objectives: string[];
  requirements: string[];
  passingScore: number;
  totalQuestions: number;
  durationMinutes: number;
}

export interface GenericModuleSeed {
  id: string;
  slug: string;
  title: string;
  description: string;
  sortOrder: number;
}

export interface GenericNoteSeed {
  id: string;
  moduleId: string;
  slug: string;
  title: string;
  explanation: string;
  syntax: string;
  codeExample: string;
  expectedOutput: string;
  importantPoints: string[];
  sortOrder: number;
}

export interface GenericQuestionSeed {
  id: string;
  moduleId: string;
  questionNumber: number;
  questionText: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  explanation: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface CourseRegistryEntry {
  id: string;
  slug: string;
  title: string;
  shortFileLabel: string;
  certificatePrefix: 'CV-WD' | 'CV-JD';
  receiptPrefix: 'cvwd' | 'cvjd';
  durationLabel: string;
  examFeeInr: number;
  examFeePaise: number;
  currency: 'INR';
  totalQuestions: number;
  durationMinutes: number;
  passingScore: number;
  modulesSpec: [CourseModuleBlueprint, CourseModuleBlueprint, CourseModuleBlueprint];
  courseSeed: GenericCourseSeed;
  modulesSeed: GenericModuleSeed[];
  notesSeed: GenericNoteSeed[];
  questionsSeed: GenericQuestionSeed[];
}

export const COURSE_REGISTRY: Record<string, CourseRegistryEntry> = {
  [WEBDEV_COURSE_ID]: {
    id: WEBDEV_COURSE_ID,
    slug: WEBDEV_COURSE.slug,
    title: WEBDEV_COURSE.title,
    shortFileLabel: 'WebDev',
    certificatePrefix: 'CV-WD',
    receiptPrefix: 'cvwd',
    durationLabel: 'Course Duration: 24 Hours',
    examFeeInr: WEBDEV_EXAM_CONFIG.examFeeInr,
    examFeePaise: WEBDEV_EXAM_CONFIG.examFeePaise,
    currency: WEBDEV_EXAM_CONFIG.currency,
    totalQuestions: WEBDEV_EXAM_CONFIG.totalQuestions,
    durationMinutes: WEBDEV_EXAM_CONFIG.durationMinutes,
    passingScore: WEBDEV_EXAM_CONFIG.passingScore,
    modulesSpec: [
      { slug: 'html', label: 'HTML', examCount: WEBDEV_EXAM_CONFIG.htmlCount },
      { slug: 'css', label: 'CSS', examCount: WEBDEV_EXAM_CONFIG.cssCount },
      { slug: 'javascript', label: 'JavaScript', examCount: WEBDEV_EXAM_CONFIG.jsCount },
    ],
    courseSeed: WEBDEV_COURSE,
    modulesSeed: WEBDEV_MODULES,
    notesSeed: WEBDEV_NOTES,
    questionsSeed: WEBDEV_QUESTIONS,
  },
  [JAVA_COURSE_ID]: {
    id: JAVA_COURSE_ID,
    slug: JAVA_COURSE.slug,
    title: JAVA_COURSE.title,
    shortFileLabel: 'JavaDev',
    certificatePrefix: 'CV-JD',
    receiptPrefix: 'cvjd',
    durationLabel: 'Course Duration: 30 Hours',
    examFeeInr: JAVA_EXAM_CONFIG.examFeeInr,
    examFeePaise: JAVA_EXAM_CONFIG.examFeePaise,
    currency: JAVA_EXAM_CONFIG.currency,
    totalQuestions: JAVA_EXAM_CONFIG.totalQuestions,
    durationMinutes: JAVA_EXAM_CONFIG.durationMinutes,
    passingScore: JAVA_EXAM_CONFIG.passingScore,
    modulesSpec: [
      { slug: 'java-core', label: 'Core Java', examCount: JAVA_EXAM_CONFIG.coreCount },
      { slug: 'java-oop', label: 'OOP & Collections', examCount: JAVA_EXAM_CONFIG.oopCount },
      { slug: 'java-advanced', label: 'Advanced Java', examCount: JAVA_EXAM_CONFIG.advancedCount },
    ],
    courseSeed: JAVA_COURSE,
    modulesSeed: JAVA_MODULES,
    notesSeed: JAVA_NOTES,
    questionsSeed: JAVA_QUESTIONS,
  },
};

export const ALL_COURSES: CourseRegistryEntry[] = Object.values(COURSE_REGISTRY);

export function resolveCourseConfig(rawCourseId?: unknown): CourseRegistryEntry {
  const cleaned = typeof rawCourseId === 'string' ? rawCourseId.trim() : '';
  if (!cleaned) {
    return COURSE_REGISTRY[WEBDEV_COURSE_ID];
  }
  const found = COURSE_REGISTRY[cleaned];
  if (!found) {
    const err = new Error('Invalid or unknown course identifier.') as Error & {
      statusCode?: number;
      code?: string;
    };
    err.statusCode = 400;
    err.code = 'INVALID_COURSE';
    throw err;
  }
  return found;
}

export function getCourseConfigByIdOrDefault(courseId?: string | null): CourseRegistryEntry {
  if (courseId && COURSE_REGISTRY[courseId]) {
    return COURSE_REGISTRY[courseId];
  }
  return COURSE_REGISTRY[WEBDEV_COURSE_ID];
}

export function isValidPaymentForCourse(
  course: CourseRegistryEntry,
  amountPaise: unknown,
  currency: unknown
): boolean {
  return (
    Number(amountPaise) === course.examFeePaise &&
    String(currency || '').toUpperCase() === course.currency
  );
}
