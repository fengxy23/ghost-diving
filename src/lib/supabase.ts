import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** Admin account email — only this user can add/edit/delete logs. */
export const adminEmail = (
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined) ??
  (import.meta.env.VITE_SITE_EMAIL as string | undefined)
)?.trim()

/** @deprecated Use adminEmail */
export const siteEmail = adminEmail

export function isSupabaseConfigured(): boolean {
  return Boolean(url && anonKey && adminEmail)
}

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured()) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_* and VITE_SITE_EMAIL (admin) to .env.local',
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
