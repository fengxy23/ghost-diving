import { getSupabase, isSupabaseConfigured, siteEmail } from '../lib/supabase'

export { isSupabaseConfigured }

export async function getSession() {
  if (!isSupabaseConfigured()) return null
  const { data, error } = await getSupabase().auth.getSession()
  if (error) throw new Error(error.message)
  return data.session
}

/** Shared site password = password of the single team Auth user (VITE_SITE_EMAIL). */
export async function unlockWithSitePassword(password: string): Promise<void> {
  if (!isSupabaseConfigured() || !siteEmail) {
    throw new Error('Supabase site login is not configured')
  }
  const { error } = await getSupabase().auth.signInWithPassword({
    email: siteEmail,
    password,
  })
  if (error) throw new Error(error.message)
}

export async function lockSite(): Promise<void> {
  if (!isSupabaseConfigured()) return
  const { error } = await getSupabase().auth.signOut()
  if (error) throw new Error(error.message)
}
