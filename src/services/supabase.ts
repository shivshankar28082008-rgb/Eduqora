/**
 * Re-exports the single canonical Supabase client from src/lib/supabase.ts
 * to avoid duplicate client instances across legacy service imports.
 */
export {
  supabase,
  isSupabaseConfigured,
  supabaseConfigError,
  SUPABASE_PROJECT_ID,
  SUPABASE_REGION,
  SUPABASE_URL,
} from '../lib/supabase';
