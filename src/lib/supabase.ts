import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabaseUrl.trim().length > 0 && supabaseAnonKey && supabaseAnonKey.trim().length > 0
);

export let hasPendingPasswordRecovery = false;

export function clearPendingPasswordRecovery() {
  hasPendingPasswordRecovery = false;
}

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!.trim(), supabaseAnonKey!.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

if (supabase) {
  supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') {
      hasPendingPasswordRecovery = true;
    } else if (event === 'SIGNED_OUT') {
      hasPendingPasswordRecovery = false;
    }
  });
}

/**
 * Ephemeral client with persistSession: false so Admins can register a new member
 * account without replacing their own active Admin session.
 */
export function createEphemeralAuthClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  return createClient(supabaseUrl!.trim(), supabaseAnonKey!.trim(), {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
