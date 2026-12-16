import {
  adminEmail,
  getSupabase,
  isSupabaseConfigured,
  visitorEmail,
} from '../lib/supabase'

export type AccessRole = 'visitor' | 'admin'

export { isSupabaseConfigured, adminEmail, visitorEmail }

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

function emailForRole(role: AccessRole): string {
  const email = role === 'admin' ? adminEmail : visitorEmail
  if (!email) {
    throw new Error(
      role === 'admin'
        ? 'Admin email is not configured (VITE_SITE_EMAIL / VITE_ADMIN_EMAIL).'
        : 'Visitor email is not configured (VITE_VISITOR_EMAIL).',
    )
  }
  return email
}

function friendlySignInError(error: { message: string; code?: string }): Error {
  const msg = error.message.toLowerCase()
  if (
    error.code === 'invalid_credentials' ||
    msg.includes('invalid login') ||
    msg.includes('invalid credentials')
  ) {
    return new Error('Wrong password. Try again, or switch Visitor / Admin.')
  }
  return new Error(error.message)
}

/**
 * Sign in with the shared visitor password or the admin password.
 * Email is fixed per role — the UI never collects personal emails.
 */
export async function signInWithAccessPassword(
  role: AccessRole,
  password: string,
): Promise<void> {
  if (!isSupabaseConfigured()) {
    throw new Error('Supabase is not configured')
  }
  const trimmed = password.trim()
  if (!trimmed) {
    throw new Error('Enter the access password.')
  }
  const { error } = await getSupabase().auth.signInWithPassword({
    email: emailForRole(role),
    password: trimmed,
  })
  if (error) throw friendlySignInError(error)
}

export async function lockSite(): Promise<void> {
  if (!isSupabaseConfigured()) return
  const { error } = await getSupabase().auth.signOut()
  if (error) throw new Error(error.message)
}
