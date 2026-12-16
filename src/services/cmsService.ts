import { getBackendBaseUrl } from './apiConfig';
import type {
  AnnouncementRecord,
  CmsCourseRecord,
  FooterContentRecord,
  GameConfigOverride,
  HomepageContentData,
  NavigationItemRecord,
  SeoOverrideRecord,
} from '../server/types/cms';

export interface PublicCmsBootstrap {
  isPreview: boolean;
  homepage: HomepageContentData;
  navigation: NavigationItemRecord[];
  footer: FooterContentRecord;
  announcements: AnnouncementRecord[];
  seoOverrides: SeoOverrideRecord[];
  gameConfigs: GameConfigOverride[];
  courses: CmsCourseRecord[];
  settings: Record<string, string>;
}

const ADMIN_SESSION_STORAGE_KEY = 'codevaible_admin_tab_token';

function readInitialAdminToken(): string | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage.getItem(ADMIN_SESSION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors
  }
  return null;
}

// Held in-memory and tab-scoped sessionStorage (cleared automatically when tab closes)
let adminMemoryToken: string | null = readInitialAdminToken();
let cachedBootstrap: PublicCmsBootstrap | null = null;
const bootstrapListeners = new Set<(data: PublicCmsBootstrap) => void>();

export function setAdminMemoryToken(token: string | null): void {
  adminMemoryToken = token;
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      if (token) {
        window.sessionStorage.setItem(ADMIN_SESSION_STORAGE_KEY, token);
      } else {
        window.sessionStorage.removeItem(ADMIN_SESSION_STORAGE_KEY);
      }
    }
  } catch {
    // Ignore storage access errors
  }
}

export function getAdminMemoryToken(): string | null {
  return adminMemoryToken;
}

function buildApiUrl(path: string): string {
  const base = getBackendBaseUrl();
  const clean = path.startsWith('/') ? path : `/${path}`;
  return `${base}${clean}`;
}

function getCandidateApiUrls(path: string): string[] {
  const clean = path.startsWith('/') ? path : `/${path}`;
  const base = getBackendBaseUrl();
  const candidates: string[] = [`${base}${clean}`];

  if (typeof window !== 'undefined' && window.location) {
    const pathname = window.location.pathname || '';
    if (pathname.startsWith('/Codevaible')) {
      candidates.push(`${base}/Codevaible${clean}`);
    } else if (pathname.startsWith('/Eduqora')) {
      candidates.push(`${base}/Eduqora${clean}`);
    }
    candidates.push(clean);
  }

  return Array.from(new Set(candidates));
}

export async function adminFetch<T = any>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (adminMemoryToken) {
    headers.set('Authorization', `Bearer ${adminMemoryToken}`);
  }

  const urls = getCandidateApiUrls(path);
  let lastNonJsonStatus = 0;

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const res = await fetch(url, {
      ...options,
      headers,
      cache: 'no-store',
      credentials: 'include',
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.toLowerCase().includes('application/json')) {
      lastNonJsonStatus = res.status;
      if (i < urls.length - 1) {
        continue;
      }
      throw new Error(
        `Admin API unavailable (${res.status}). Ensure your Node.js Express server is running and /api/* requests are not returning HTML.`
      );
    }

    const payload = await res.json().catch(() => null);
    if (!payload || typeof payload !== 'object') {
      throw new Error(`Invalid JSON response from Admin API (${res.status}).`);
    }
    if (!res.ok || payload.success === false) {
      throw new Error(payload.error || `Request failed (${res.status})`);
    }
    return payload as T;
  }

  throw new Error(
    `Admin API unavailable (${lastNonJsonStatus || 0}). Ensure your Node.js Express server is running and /api/* requests are not returning HTML.`
  );
}

export async function fetchPublicCmsBootstrap(
  previewVersion?: number | null,
  forceRefresh = false
): Promise<PublicCmsBootstrap | null> {
  if (!forceRefresh && !previewVersion && cachedBootstrap) {
    return cachedBootstrap;
  }
  try {
    const query = previewVersion ? `?previewVersion=${encodeURIComponent(String(previewVersion))}` : '';
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (adminMemoryToken) {
      headers.Authorization = `Bearer ${adminMemoryToken}`;
    }
    const res = await fetch(buildApiUrl(`/api/cms/bootstrap${query}`), {
      method: 'GET',
      headers,
      cache: 'no-store',
      credentials: 'include',
    });
    const contentType = res.headers.get('content-type') || '';
    if (!res.ok || !contentType.toLowerCase().includes('application/json')) {
      return cachedBootstrap;
    }
    const json = await res.json();
    if (json?.success && json?.data) {
      if (!previewVersion) {
        cachedBootstrap = json.data as PublicCmsBootstrap;
      }
      bootstrapListeners.forEach((cb) => cb(json.data as PublicCmsBootstrap));
      return json.data as PublicCmsBootstrap;
    }
  } catch {
    // Graceful fallback to static code defaults when backend is unreachable
  }
  return cachedBootstrap;
}

export function getCachedCmsBootstrap(): PublicCmsBootstrap | null {
  return cachedBootstrap;
}

export function subscribeCmsBootstrap(listener: (data: PublicCmsBootstrap) => void): () => void {
  bootstrapListeners.add(listener);
  return () => {
    bootstrapListeners.delete(listener);
  };
}

export function invalidateCmsBootstrap(): void {
  cachedBootstrap = null;
  void fetchPublicCmsBootstrap(null, true);
}

// -----------------------------------------------------------------------------
// Non-blocking Student Dual-Persistence Sync Helpers
// -----------------------------------------------------------------------------
async function postQuietly(path: string, body: unknown): Promise<void> {
  try {
    await fetch(buildApiUrl(path), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    // Never interrupt student UX if backend sync is offline
  }
}

export function syncStudentProfileToServer(payload: {
  id: string;
  firebaseUid?: string | null;
  name: string;
  email: string;
  avatar?: string | null;
  xp?: number;
  coins?: number;
  level?: number;
  streak?: number;
  lastActiveDate?: string | null;
}): void {
  if (!payload.id || !payload.email) return;
  void postQuietly('/api/student/sync-profile', payload);
}

export function syncLessonProgressToServer(payload: {
  userId: string;
  lessonId: string;
  courseId: string;
  xpEarned: number;
}): void {
  if (!payload.userId || payload.userId === 'usr_guest') return;
  void postQuietly('/api/student/sync-progress', payload);
}

export function syncProjectToServer(payload: {
  id: string;
  userId: string | null;
  authorName?: string;
  authorEmail?: string;
  title: string;
  description: string;
  language: string;
  files: Array<{ id: string; name: string; language: string; content: string; isEntry?: boolean }>;
}): void {
  void postQuietly('/api/student/sync-project', payload);
}

export function syncQuizAttemptToServer(payload: {
  quizId: string;
  userId: string | null;
  score: number;
  totalQuestions: number;
  correctCount: number;
  xpEarned: number;
}): void {
  void postQuietly('/api/student/sync-quiz-attempt', payload);
}

export function syncContactMessageToServer(payload: {
  name: string;
  email: string;
  topic: string;
  message: string;
}): void {
  void postQuietly('/api/public/contact', payload);
}
