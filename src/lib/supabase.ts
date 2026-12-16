import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Canonical single Supabase client configuration (Supabase JS v2).
 * Reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (or legacy VITE_SUPABASE_ANON_KEY),
 * and supports one-time runtime hydration from /api/auth/public-config when secrets are
 * supplied on the Node server at runtime without rebuilding dist/.
 * Never stores or exposes service_role / secret keys.
 */
export const SUPABASE_PROJECT_ID =
  (import.meta.env.VITE_SUPABASE_PROJECT_ID || 'xvupjdemgqwyvkaecvhw').trim();

export const SUPABASE_REGION =
  (import.meta.env.VITE_SUPABASE_REGION || 'ap-northeast-1').trim();

function isForbiddenSecretKey(key: string): boolean {
  const trimmed = key.trim();
  if (!trimmed) return false;
  if (trimmed.toLowerCase().includes('service_role') || trimmed.startsWith('sb_secret_')) {
    return true;
  }
  const parts = trimmed.split('.');
  if (parts.length === 3) {
    try {
      const payloadJson = atob(parts[1].replace(/-/g, '+').replace(/_/g, '/'));
      const payload = JSON.parse(payloadJson);
      if (payload?.role === 'service_role' || payload?.role === 'supabase_admin') {
        return true;
      }
    } catch {
      // Non-JWT publishable key format (e.g. sb_publishable_...)
    }
  }
  return false;
}

function resolveSupabaseUrl(rawUrl?: string): { url: string; error: string | null } {
  const candidate = (rawUrl || import.meta.env.VITE_SUPABASE_URL || `https://${SUPABASE_PROJECT_ID}.supabase.co`).trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { url: '', error: 'Supabase URL must use https:// or http://.' };
    }
    return { url: candidate.replace(/\/+$/, ''), error: null };
  } catch {
    return { url: '', error: 'VITE_SUPABASE_URL is not a valid URL.' };
  }
}

const initialUrlCheck = resolveSupabaseUrl();
const initialKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

let activeUrl = initialUrlCheck.url || `https://${SUPABASE_PROJECT_ID}.supabase.co`;
let activeConfigError: string | null = initialUrlCheck.error;

if (!activeConfigError) {
  if (!initialKey) {
    activeConfigError =
      `Missing VITE_SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_ANON_KEY) for Supabase project ${SUPABASE_PROJECT_ID}. Add it in Secrets or .env.`;
  } else if (isForbiddenSecretKey(initialKey)) {
    activeConfigError = 'Refusing to initialize browser client with a privileged secret/service_role key.';
  }
}

function buildSupabaseClient(url: string, key: string): SupabaseClient {
  return createClient(url, key, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      flowType: 'pkce',
    },
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  });
}

// Single shared client instance across the entire app
let supabaseSingleton: SupabaseClient | null =
  !activeConfigError && activeUrl && initialKey
    ? buildSupabaseClient(activeUrl, initialKey)
    : null;

let runtimeHydrationPromise: Promise<boolean> | null = null;

/**
 * Attempts once to hydrate Supabase public config from the local Express server
 * when secrets were injected into server process.env rather than build-time Vite env.
 */
export async function hydrateSupabaseFromServer(): Promise<boolean> {
  if (supabaseSingleton) return true;
  if (typeof window === 'undefined') return false;
  if (runtimeHydrationPromise) return runtimeHydrationPromise;

  runtimeHydrationPromise = (async () => {
    const pathname = window.location?.pathname || '';
    const candidatePaths = pathname.startsWith('/Codevaible')
      ? ['/Codevaible/api/auth/public-config', '/api/auth/public-config']
      : pathname.startsWith('/Eduqora')
      ? ['/Eduqora/api/auth/public-config', '/api/auth/public-config']
      : ['/api/auth/public-config'];

    for (const endpoint of candidatePaths) {
      try {
        const controller = new AbortController();
        const timer = window.setTimeout(() => controller.abort(), 2500);
        const res = await fetch(endpoint, {
          headers: { Accept: 'application/json' },
          signal: controller.signal,
        });
        window.clearTimeout(timer);
        if (!res.ok) continue;
        const ct = res.headers.get('content-type') || '';
        if (!ct.toLowerCase().includes('application/json')) continue;
        const data = (await res.json()) as {
          configured?: boolean;
          url?: string;
          publishableKey?: string;
        };
        const key = (data.publishableKey || '').trim();
        const urlCheck = resolveSupabaseUrl(data.url);
        if (data.configured && !urlCheck.error && key && !isForbiddenSecretKey(key)) {
          if (!supabaseSingleton) {
            activeUrl = urlCheck.url;
            activeConfigError = null;
            supabaseSingleton = buildSupabaseClient(activeUrl, key);
          }
          return true;
        }
        // Valid JSON response confirming Supabase is not configured; stop trying other paths
        return false;
      } catch {
        // Try next candidate or static fallback
      }
    }
    return false;
  })();

  return runtimeHydrationPromise;
}

export function getSupabaseClient(): SupabaseClient | null {
  return supabaseSingleton;
}

export function getSupabaseConfigError(): string | null {
  return activeConfigError;
}

export function isSupabaseConfigured(): boolean {
  return supabaseSingleton !== null && !activeConfigError;
}

export const SUPABASE_URL = activeUrl;
export const supabaseConfigError = activeConfigError;
export const supabase = supabaseSingleton;
