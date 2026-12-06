import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const explicitMock = import.meta.env.VITE_USE_MOCK as string | undefined;

const hasRealSupabaseConfig =
  Boolean(supabaseUrl) &&
  Boolean(supabaseAnonKey) &&
  !supabaseUrl!.includes('YOUR_PROJECT_REF') &&
  !supabaseAnonKey!.includes('YOUR_SUPABASE_ANON_KEY');

/**
 * Runs in local mock-data mode when VITE_USE_MOCK=true OR when Supabase credentials
 * have not yet been configured in .env.local.
 */
export const USE_MOCK_MODE = explicitMock === 'true' || !hasRealSupabaseConfig;

export const supabase: SupabaseClient | null =
  !USE_MOCK_MODE && supabaseUrl && supabaseAnonKey
    ? createClient(supabaseUrl, supabaseAnonKey)
    : null;

/**
 * Maps a student/staff ID (e.g. STU-2026-001) to a deterministic Supabase Auth email.
 */
export function studentIdToAuthEmail(studentId: string): string {
  const slug = studentId.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '-');
  return `${slug}@parksmart.edu`;
}
