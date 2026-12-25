import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();
const demoFlag = (import.meta.env.VITE_ENABLE_DEMO_MODE as string | undefined)?.trim();

const looksLikePlaceholder =
  !supabaseUrl ||
  !supabaseAnonKey ||
  supabaseUrl.includes('your-project-ref') ||
  supabaseAnonKey.includes('your-supabase-anon');

export const isSupabaseConfigured = !looksLikePlaceholder;

/**
 * Local Demo Mode is enabled ONLY when Supabase credentials are absent
 * (and VITE_ENABLE_DEMO_MODE is not explicitly set to "false").
 * When live Supabase credentials are supplied, all operations go directly
 * to Supabase Auth + PostgreSQL + RLS with zero mock fallback.
 */
export const isDemoMode = !isSupabaseConfigured && demoFlag !== 'false';

let clientInstance: SupabaseClient | null = null;

if (isSupabaseConfigured && supabaseUrl && supabaseAnonKey) {
  clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });
}

export const supabase = clientInstance;
