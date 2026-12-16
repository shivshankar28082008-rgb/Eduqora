import { getBackendBaseUrl } from './apiConfig';
import type {
  AnnouncementRecord,
  CmsCourseRecord,
  CmsLessonRecord,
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
const CMS_SYNC_STORAGE_KEY = 'codevaible_cms_sync_ts';
const CMS_SYNC_CHANNEL = 'codevaible_cms_sync';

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
let cachedLessons: CmsLessonRecord[] | null = null;
let bootstrapLoaded = false;
let lessonsLoaded = false;
let inflightBootstrapPromise: Promise<PublicCmsBootstrap | null> | null = null;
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

async function fetchPublicJson<T>(path: string, headers: Record<string, string> = {}): Promise<T | null> {
  const urls = getCandidateApiUrls(path);
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json', ...headers },
        cache: 'no-store',
        credentials: 'include',
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.toLowerCase().includes('application/json')) {
        continue;
      }
      return (await res.json()) as T;
    } catch {
      // Try next candidate URL
    }
  }
  return null;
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
  if (!forceRefresh && !previewVersion && cachedBootstrap && bootstrapLoaded && lessonsLoaded) {
    return cachedBootstrap;
  }
  if (!forceRefresh && !previewVersion && inflightBootstrapPromise) {
    return inflightBootstrapPromise;
  }

  const runner = (async () => {
    try {
      const query = previewVersion
        ? `?previewVersion=${encodeURIComponent(String(previewVersion))}`
        : '';
      const headers: Record<string, string> = {};
      if (adminMemoryToken) {
        headers.Authorization = `Bearer ${adminMemoryToken}`;
      }

      const [bootstrapJson, lessonsJson] = await Promise.all([
        fetchPublicJson<{ success?: boolean; data?: PublicCmsBootstrap }>(
          `/api/cms/bootstrap${query}`,
          headers
        ),
        fetchPublicJson<{ success?: boolean; items?: CmsLessonRecord[] }>('/api/cms/lessons'),
      ]);

      if (lessonsJson?.success && Array.isArray(lessonsJson.items)) {
        cachedLessons = lessonsJson.items;
        lessonsLoaded = true;
      }

      if (bootstrapJson?.success && bootstrapJson?.data) {
        if (!previewVersion) {
          cachedBootstrap = bootstrapJson.data;
          bootstrapLoaded = true;
        }
        bootstrapListeners.forEach((cb) => cb(bootstrapJson.data as PublicCmsBootstrap));
        return bootstrapJson.data;
      }
    } catch {
      // Graceful fallback to static code defaults when backend is unreachable
    } finally {
      if (!previewVersion) {
        inflightBootstrapPromise = null;
      }
    }
    return cachedBootstrap;
  })();

  if (!previewVersion) {
    inflightBootstrapPromise = runner;
  }
  return runner;
}

export function getCachedCmsBootstrap(): PublicCmsBootstrap | null {
  return cachedBootstrap;
}

export function getCachedCmsLessons(): CmsLessonRecord[] | null {
  return cachedLessons;
}

export function hasCmsBootstrapLoaded(): boolean {
  return bootstrapLoaded;
}

export function hasCmsLessonsLoaded(): boolean {
  return lessonsLoaded;
}

export function subscribeCmsBootstrap(listener: (data: PublicCmsBootstrap) => void): () => void {
  bootstrapListeners.add(listener);
  return () => {
    bootstrapListeners.delete(listener);
  };
}

function broadcastCmsUpdate(): void {
  if (typeof window === 'undefined') return;
  try {
    if ('BroadcastChannel' in window) {
      const ch = new BroadcastChannel(CMS_SYNC_CHANNEL);
      ch.postMessage({ type: 'cms-updated', at: Date.now() });
      ch.close();
    }
  } catch {
    // Ignore BroadcastChannel errors
  }
  try {
    window.localStorage.setItem(CMS_SYNC_STORAGE_KEY, String(Date.now()));
  } catch {
    // Ignore storage quota/privacy errors
  }
}

export async function invalidateCmsBootstrap(): Promise<PublicCmsBootstrap | null> {
  cachedBootstrap = null;
  cachedLessons = null;
  bootstrapLoaded = false;
  lessonsLoaded = false;
  broadcastCmsUpdate();
  return fetchPublicCmsBootstrap(null, true);
}

// Listen for CMS updates from other open browser tabs (e.g. Admin in tab 1, Website in tab 2)
if (typeof window !== 'undefined') {
  try {
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel(CMS_SYNC_CHANNEL);
      channel.onmessage = () => {
        void fetchPublicCmsBootstrap(null, true);
      };
    }
  } catch {
    // Ignore BroadcastChannel init errors
  }

  window.addEventListener('storage', (e) => {
    if (e.key === CMS_SYNC_STORAGE_KEY) {
      void fetchPublicCmsBootstrap(null, true);
    }
  });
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
