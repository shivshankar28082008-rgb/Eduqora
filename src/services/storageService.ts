import { UserProfile, Project, UserProgress, ActivityItem } from '../types';
import { PROJECT_TEMPLATES } from '../data/projectTemplates';

const KEYS = {
  USER: 'codevaible_user',
  PROJECTS: 'codevaible_projects',
  PROGRESS: 'codevaible_progress',
  ACTIVITIES: 'codevaible_activities',
  THEME: 'codevaible_theme',
};

const LEGACY_KEYS = {
  USER: 'eduqora_user',
  PROJECTS: 'eduqora_projects',
  PROGRESS: 'eduqora_progress',
  ACTIVITIES: 'eduqora_activities',
  THEME: 'eduqora_theme',
};

const PROGRESS_MIGRATION_KEY = 'codevaible_progress_v2';

const DEFAULT_USER: UserProfile = {
  id: 'usr_codevaible_demo',
  name: 'Codevaible Learner',
  email: 'learner@codevaible.in',
  level: 1,
  xp: 0,
  streak: 0,
  lastActiveDate: new Date().toISOString().split('T')[0],
  joinedDate: new Date().toISOString().split('T')[0],
  settings: {
    theme: 'light',
    editorFontSize: 14,
    editorTheme: 'dark',
    autoRun: true,
  },
};

const DEFAULT_PROGRESS: UserProgress = {
  completedLessons: [],
  completedChallenges: [],
  lastVisitedLesson: undefined,
  languageProgress: {
    html: 0,
    css: 0,
    javascript: 0,
    python: 0,
    sql: 0,
    c: 0,
    cpp: 0,
    java: 0,
    php: 0,
    go: 0,
    rust: 0,
    csharp: 0,
  },
};

const DEFAULT_ACTIVITIES: ActivityItem[] = [];

function seedDefaultProjects(): Project[] {
  return PROJECT_TEMPLATES.map((tmpl, idx) => ({
    id: 'proj-' + tmpl.id,
    title: tmpl.title,
    description: tmpl.description,
    language: tmpl.language,
    files: tmpl.files.map((f, fIdx) => ({
      id: `f-${tmpl.id}-${fIdx}`,
      name: f.name,
      language: f.language,
      content: f.content,
      isEntry: f.isEntry,
    })),
    createdAt: Date.now() - (idx + 1) * 86400000,
    updatedAt: Date.now() - idx * 3600000,
  }));
}

export const storageService = {
  getUser(): UserProfile {
    try {
      const data = localStorage.getItem(KEYS.USER) || localStorage.getItem(LEGACY_KEYS.USER);
      if (data) return JSON.parse(data);
      localStorage.setItem(KEYS.USER, JSON.stringify(DEFAULT_USER));
      return DEFAULT_USER;
    } catch {
      return DEFAULT_USER;
    }
  },

  saveUser(user: UserProfile): void {
    try {
      localStorage.setItem(KEYS.USER, JSON.stringify(user));
    } catch (e) {
      console.warn('LocalStorage saveUser error', e);
    }
  },

  getProgress(): UserProgress {
    try {
      const migrated = localStorage.getItem(PROGRESS_MIGRATION_KEY) === '1';
      const data = localStorage.getItem(KEYS.PROGRESS) || localStorage.getItem(LEGACY_KEYS.PROGRESS);
      if (data) {
        const parsed = JSON.parse(data) as UserProgress;
        const isLegacySeed =
          !migrated &&
          Array.isArray(parsed?.completedLessons) &&
          parsed.completedLessons.length === 3 &&
          parsed.completedLessons[0] === 'html-intro' &&
          parsed.completedLessons[1] === 'html-document-structure' &&
          parsed.completedLessons[2] === 'css-intro' &&
          parsed.languageProgress?.html === 35;

        if (isLegacySeed) {
          localStorage.setItem(KEYS.PROGRESS, JSON.stringify(DEFAULT_PROGRESS));
          localStorage.setItem(PROGRESS_MIGRATION_KEY, '1');
          return DEFAULT_PROGRESS;
        }
        if (!migrated) {
          localStorage.setItem(PROGRESS_MIGRATION_KEY, '1');
        }
        return parsed;
      }
      localStorage.setItem(KEYS.PROGRESS, JSON.stringify(DEFAULT_PROGRESS));
      localStorage.setItem(PROGRESS_MIGRATION_KEY, '1');
      return DEFAULT_PROGRESS;
    } catch {
      return DEFAULT_PROGRESS;
    }
  },

  saveProgress(progress: UserProgress): void {
    try {
      localStorage.setItem(KEYS.PROGRESS, JSON.stringify(progress));
    } catch (e) {
      console.warn('LocalStorage saveProgress error', e);
    }
  },

  resetProgress(): void {
    try {
      localStorage.setItem(KEYS.PROGRESS, JSON.stringify(DEFAULT_PROGRESS));
      localStorage.setItem(KEYS.ACTIVITIES, JSON.stringify(DEFAULT_ACTIVITIES));
      const user = this.getUser();
      this.saveUser({ ...user, level: 1, xp: 0 });
    } catch (e) {
      console.warn('LocalStorage resetProgress error', e);
    }
  },

  getProjects(): Project[] {
    try {
      const data = localStorage.getItem(KEYS.PROJECTS) || localStorage.getItem(LEGACY_KEYS.PROJECTS);
      if (data) {
        const parsed = JSON.parse(data);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      const seeded = seedDefaultProjects();
      localStorage.setItem(KEYS.PROJECTS, JSON.stringify(seeded));
      return seeded;
    } catch {
      return seedDefaultProjects();
    }
  },

  saveProjects(projects: Project[]): void {
    try {
      localStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects));
    } catch (e) {
      console.warn('LocalStorage saveProjects error', e);
    }
  },

  getActivities(): ActivityItem[] {
    try {
      const data = localStorage.getItem(KEYS.ACTIVITIES) || localStorage.getItem(LEGACY_KEYS.ACTIVITIES);
      if (data) return JSON.parse(data);
      localStorage.setItem(KEYS.ACTIVITIES, JSON.stringify(DEFAULT_ACTIVITIES));
      return DEFAULT_ACTIVITIES;
    } catch {
      return DEFAULT_ACTIVITIES;
    }
  },

  addActivity(activity: Omit<ActivityItem, 'id' | 'timestamp'>): void {
    try {
      const current = this.getActivities();
      const newItem: ActivityItem = {
        ...activity,
        id: 'act-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        timestamp: Date.now(),
      };
      const updated = [newItem, ...current].slice(0, 30);
      localStorage.setItem(KEYS.ACTIVITIES, JSON.stringify(updated));
    } catch (e) {
      console.warn('LocalStorage addActivity error', e);
    }
  },

  getTheme(): 'light' | 'dark' {
    try {
      const explicit = localStorage.getItem('codevaible-theme-explicit') === '1';
      const val =
        localStorage.getItem('codevaible-theme') ||
        localStorage.getItem(KEYS.THEME);
      if (explicit && (val === 'light' || val === 'dark')) return val;
      return 'light';
    } catch {
      return 'light';
    }
  },

  saveTheme(theme: 'light' | 'dark'): void {
    try {
      localStorage.setItem(KEYS.THEME, theme);
      localStorage.setItem('codevaible-theme', theme);
      localStorage.setItem('codevaible-theme-explicit', '1');
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else {
        document.documentElement.classList.remove('dark');
      }
    } catch (e) {
      console.warn('LocalStorage saveTheme error', e);
    }
  },
};
