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

function friendlyAuthError(error: { message: string; code?: string }): Error {
  const code = error.code ?? ''
  const msg = error.message.toLowerCase()
  if (
    code === 'over_email_send_rate_limit' ||
    msg.includes('email rate limit')
  ) {
    return new Error(
      'Sign-up is temporarily blocked: Supabase hit its email send limit. In Supabase → Authentication → Providers → Email, turn off “Confirm email”, wait a few minutes, then try again.',
    )
  }
  if (code === 'signup_disabled' || msg.includes('signups not allowed')) {
    return new Error(
      'Sign-ups are disabled in Supabase. Enable Email sign-ups under Authentication → Providers → Email.',
    )
  }
  return new Error(error.message)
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
  if (error) throw friendlyAuthError(error)

  // Supabase may return a placeholder user (empty identities) for an
  // already-registered email when confirmations are on — no real account created.
  const identities = data.user?.identities
  if (
    !data.session &&
    Array.isArray(identities) &&
    identities.length === 0
  ) {
    throw new Error(
      'This email may already have an account. Try Sign in, or use a different email.',
    )
  }

  return { needsEmailConfirmation: !data.session }
}

export async function lockSite(): Promise<void> {
  if (!isSupabaseConfigured()) return
  const { error } = await getSupabase().auth.signOut()
  if (error) throw new Error(error.message)
}
