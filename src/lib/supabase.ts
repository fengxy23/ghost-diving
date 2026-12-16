import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Admin account email — only this user can add/edit/delete logs. */
export const adminEmail = (
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) ??
  (import.meta.env.VITE_SITE_EMAIL as string | undefined)
)?.trim()

/**
 * Shared visitor account email (password is the club visitor password).
 * Create this user once in Supabase Auth; do not enable public sign-up.
 */
export const visitorEmail = (
  import.meta.env.VITE_VISITOR_EMAIL as string | undefined
)?.trim()

/** @deprecated Use adminEmail */
export const siteEmail = adminEmail

export function isSupabaseConfigured(): boolean {
  return Boolean(url && anonKey && adminEmail && visitorEmail)
}

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_*, VITE_SITE_EMAIL (admin), and VITE_VISITOR_EMAIL to .env.local',
    )
  }
  if (!client) {
    client = createClient(url!, anonKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  }
  return client
}
