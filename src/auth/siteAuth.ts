import {
  adminEmail,
  getSupabase,
  isSupabaseConfigured,
} from '../lib/supabase'

export { isSupabaseConfigured, adminEmail }

export async function getSession() {
  if (!isSupabaseConfigured()) return null
  const { data, error } = await getSupabase().auth.getSession()
  if (error) throw new Error(error.message)
  return data.session
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email || !adminEmail) return false
  return email.trim().toLowerCase() === adminEmail.toLowerCase()
}

export async function getAuthUser() {
  if (!isSupabaseConfigured()) return null
  const { data, error } = await getSupabase().auth.getUser()
  if (error) throw new Error(error.message)
  return data.user
}

export async function signInWithEmail(
  email: string,
  password: string,
): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured')
  }
  const { error } = await getSupabase().auth.signInWithPassword({
    email: email.trim(),
    password,
  })
  if (error) throw new Error(error.message)
}

export async function signUpWithEmail(
  email: string,
  password: string,
): Promise<{ needsEmailConfirmation: boolean }> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured')
  }
  const { data, error } = await getSupabase().auth.signUp({
    email: email.trim(),
    password,
  })
  if (error) throw new Error(error.message)
  return { needsEmailConfirmation: !data.session }
}

export async function lockSite(): Promise<void> {
  if (!isSupabaseConfigured()) return
  const { error } = await getSupabase().auth.signOut()
  if (error) throw new Error(error.message)
}
