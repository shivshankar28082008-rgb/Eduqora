/**
 * Re-exports the single canonical Supabase client helpers from src/lib/supabase.ts
 * to prevent duplicate client instances across the codebase.
 */
export {
  supabase,
  getSupabaseClient,
  hydrateSupabaseFromServer,
  getSupabaseConfigError,
  isSupabaseConfigured,
  supabaseConfigError,
  SUPABASE_PROJECT_ID,
  SUPABASE_REGION,
  SUPABASE_URL,
} from '../lib/supabase';
