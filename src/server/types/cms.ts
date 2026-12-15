export type AdminRole = 'super_admin' | 'editor' | 'moderator';

export interface HomepageFeatureCard {
  id: string;
  icon: string;
  title: string;
  description: string;
}

export interface HomepageStepCard {
  id: string;
  number: string;
  title: string;
  description: string;
}

export interface HomepageContentData {
  hero: {
    eyebrow: string;
    headingPrefix: string;
    headingHighlight: string;
    description: string;
    primaryCtaText: string;
    primaryCtaUrl: string;
    secondaryCtaText: string;
    secondaryCtaUrl: string;
    tertiaryCtaText: string;
    tertiaryCtaUrl: string;
    trustBadges: string[];
    heroImageUrl: string;
  };
  dsaSpotlight: {
    eyebrow: string;
    heading: string;
    description: string;
    highlights: string[];
    primaryCtaText: string;
    primaryCtaUrl: string;
    secondaryCtaText: string;
    secondaryCtaUrl: string;
  };
  tracksSection: {
    heading: string;
    subheading: string;
    ctaText: string;
    ctaUrl: string;
  };
  quickLabSection: {
    heading: string;
    subheading: string;
  };
  whySection: {
    heading: string;
    subheading: string;
    features: HomepageFeatureCard[];
  };
  howItWorksSection: {
    heading: string;
    subheading: string;
    steps: HomepageStepCard[];
  };
  finalCtaSection: {
    heading: string;
    subheading: string;
    primaryCtaText: string;
    primaryCtaUrl: string;
    secondaryCtaText: string;
    secondaryCtaUrl: string;
  };
  homepageAnnouncement: {
    enabled: boolean;
    badge: string;
    text: string;
    ctaText: string;
    ctaUrl: string;
  };
}

export interface HomepageVersionRecord {
  id: number;
  version: number;
  status: 'draft' | 'published' | 'archived';
  content: HomepageContentData;
  notes: string;
  createdBy: string | null;
  publishedBy: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type NavigationLocation =
  | 'navbar'
  | 'footer_learn'
  | 'footer_tools'
  | 'footer_company'
  | 'footer_legal';

export interface NavigationItemRecord {
  id: number;
  location: NavigationLocation;
  label: string;
  href: string;
  icon: string;
  highlight: boolean;
  sortOrder: number;
  isEnabled: boolean;
  isExternal: boolean;
}

export interface FooterContentRecord {
  brandTagline: string;
  editionBadge: string;
  mottoText: string;
  copyrightText: string;
  supportEmail: string;
  legalNote: string;
  socialLinks: Array<{ label: string; href: string }>;
}

export interface SeoOverrideRecord {
  routeKey: string;
  title: string;
  description: string;
  keywords: string;
  ogTitle: string;
  ogDescription: string;
  socialImage: string;
  canonicalUrl: string;
  noindex: boolean;
}

export interface AnnouncementRecord {
  id: number;
  title: string;
  message: string;
  badgeText: string;
  ctaLabel: string;
  ctaUrl: string;
  placement: 'homepage' | 'dashboard' | 'both';
  status: 'draft' | 'scheduled' | 'published' | 'unpublished';
  scheduledAt: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameConfigOverride {
  gameId: string;
  title: string;
  subtitle: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  xpMultiplier: number;
  coinMultiplier: number;
  isEnabled: boolean;
  dailyChallengeTitle: string;
  dailyBonusXp: number;
  dailyBonusCoins: number;
}

export interface AdminUserRecord {
  id: number;
  email: string;
  name: string;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface StudentRecord {
  id: string;
  firebaseUid: string | null;
  name: string;
  email: string;
  avatar: string | null;
  role: string;
  status: 'active' | 'deactivated' | 'restricted';
  xp: number;
  coins: number;
  level: number;
  streak: number;
  lastActiveDate: string | null;
  joinedAt: string;
  completedLessonsCount?: number;
  projectsCount?: number;
  quizAttemptsCount?: number;
}

export interface CmsCourseRecord {
  id: string;
  slug: string;
  name: string;
  shortDesc: string;
  description: string;
  category: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  thumbnailUrl: string;
  color: string;
  badgeBg: string;
  iconName: string;
  lessonCount: number;
  sortOrder: number;
  isPublished: boolean;
  isPopular: boolean;
  videoEmbedUrl: string;
}

export interface CmsLessonRecord {
  id: string;
  courseId: string;
  languageId: string;
  slug: string;
  orderIndex: number;
  title: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  estimatedMinutes: number;
  whatIsIt: string;
  whyUseIt: string;
  syntax: string;
  exampleCode: string;
  cssCode: string;
  jsCode: string;
  expectedOutput: string;
  explanation: string;
  importantNotes: string[];
  commonMistakes: string[];
  practice: Record<string, unknown> | null;
  quiz: Record<string, unknown> | null;
  isPublished: boolean;
}

export interface CmsQuizRecord {
  id: string;
  courseId: string;
  lessonId: string | null;
  title: string;
  slug: string;
  description: string;
  difficulty: 'Beginner' | 'Intermediate' | 'Advanced';
  timeLimitSec: number;
  totalMarks: number;
  passingMarks: number;
  isPublished: boolean;
  questionCount?: number;
}

export interface CmsQuizQuestionRecord {
  id: string;
  quizId: string;
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  marks: number;
  sortOrder: number;
}

export interface CmsProjectSubmissionRecord {
  id: string;
  userId: string;
  authorName: string;
  authorEmail: string;
  title: string;
  description: string;
  language: string;
  files: Array<{ id: string; name: string; language: string; content: string; isEntry?: boolean }>;
  status: 'draft' | 'published' | 'archived' | 'removed';
  moderationStatus: 'pending' | 'approved' | 'rejected';
  isFeatured: boolean;
  reviewerNotes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminActivityLogRecord {
  id: number;
  adminId: number | null;
  adminEmail: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}
