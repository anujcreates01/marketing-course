import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error('Supabase configuration is missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local.');
  }
  if (new URL(url).hostname !== 'oiuyckogfrrfrheuueyl.supabase.co') {
    throw new Error('Supabase project URL does not match the approved marketing-course project.');
  }
  client ??= createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: true, detectSessionInUrl: false },
  });
  return client;
}

export function clearLegacyStoredAuthSession(): void {
  const url = import.meta.env.VITE_SUPABASE_URL;
  if (!url) return;
  let hostname: string;
  try { hostname = new URL(url).hostname; }
  catch { return; }
  if (hostname !== 'oiuyckogfrrfrheuueyl.supabase.co') return;
  const storageKey = `sb-${hostname.split('.')[0]}-auth-token`;
  for (const storageName of ['localStorage', 'sessionStorage'] as const) {
    try {
      globalThis[storageName]?.removeItem(storageKey);
    } catch {
      // Storage can be unavailable; the current Auth client never reads it.
    }
  }
}

export function getSharedAuthEmail(): string {
  const email = import.meta.env.VITE_SUPABASE_AUTH_EMAIL;
  if (!email) throw new Error('Supabase Auth email is missing from .env.local.');
  return email;
}
