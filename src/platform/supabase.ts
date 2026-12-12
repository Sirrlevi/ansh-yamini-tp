import { createClient } from '@supabase/supabase-js';

export const SUPABASE_URL: string = import.meta.env.VITE_SUPABASE_URL ?? '';
/** The public "anon" / publishable key. It is meant for browsers; row level security protects the data. */
const ANON_KEY: string = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const isConfigured = Boolean(SUPABASE_URL && ANON_KEY);
export const FUNCTIONS_URL = `${SUPABASE_URL}/functions/v1`;
export const BUCKET = 'proposal-media';

// A placeholder URL keeps the app (landing, legal pages, demo link) usable before Supabase is configured.
export const supabase = createClient(SUPABASE_URL || 'http://localhost:54321', ANON_KEY || 'public-anon-key-not-configured', {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
