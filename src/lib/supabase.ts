import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * Canonical single Supabase client configuration (Supabase JS v2).
 * Reads VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY (with legacy VITE_SUPABASE_ANON_KEY fallback).
 * Never stores or exposes service_role / secret keys.
 */
export const SUPABASE_PROJECT_ID =
  (import.meta.env.VITE_SUPABASE_PROJECT_ID || 'xvupjdemgqwyvkaecvhw').trim();

export const SUPABASE_REGION =
  (import.meta.env.VITE_SUPABASE_REGION || 'ap-northeast-1').trim();

const RAW_SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const RAW_SUPABASE_KEY = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  ''
).trim();

function validateSupabaseEnv(): { url: string; key: string; error: string | null } {
  const missing: string[] = [];

  if (!RAW_SUPABASE_URL) {
    missing.push('VITE_SUPABASE_URL');
  } else {
    try {
      const parsed = new URL(RAW_SUPABASE_URL);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return {
          url: '',
          key: '',
          error: 'VITE_SUPABASE_URL must be a valid HTTP/HTTPS Supabase project URL.',
        };
      }
    } catch {
      return {
        url: '',
        key: '',
        error: 'VITE_SUPABASE_URL is not a valid URL.',
      };
    }
  }

  if (!RAW_SUPABASE_KEY) {
    missing.push('VITE_SUPABASE_PUBLISHABLE_KEY');
  }

  if (RAW_SUPABASE_KEY && RAW_SUPABASE_KEY.toLowerCase().includes('service_role')) {
    return {
      url: RAW_SUPABASE_URL,
      key: '',
      error: 'Refusing to initialize client with a service_role key in browser code.',
    };
  }

  if (missing.length > 0) {
    return {
      url: RAW_SUPABASE_URL,
      key: RAW_SUPABASE_KEY,
      error: `Missing Supabase environment variable(s): ${missing.join(', ')}. Configure them in your environment secrets.`,
    };
  }

  return {
    url: RAW_SUPABASE_URL,
    key: RAW_SUPABASE_KEY,
    error: null,
  };
}

const envCheck = validateSupabaseEnv();

if (envCheck.error && typeof console !== 'undefined') {
  console.warn(`[Codevaible Auth] ${envCheck.error}`);
}

export const SUPABASE_URL = envCheck.url || `https://${SUPABASE_PROJECT_ID}.supabase.co`;
export const supabaseConfigError: string | null = envCheck.error;

export function isSupabaseConfigured(): boolean {
  return Boolean(!envCheck.error && envCheck.url && envCheck.key);
}

// Initialize exactly one shared Supabase JS v2 client
export const supabase: SupabaseClient | null = isSupabaseConfigured()
  ? createClient(envCheck.url, envCheck.key, {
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
    })
  : null;
