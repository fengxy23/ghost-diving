import { useState, type FormEvent } from 'react'
import { signInWithEmail, signUpWithEmail } from '../auth/siteAuth'

type AuthGateProps = {
  onAuthenticated: () => void
}

type AuthMode = 'sign-in' | 'sign-up'

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setInfo(null)
    try {
      if (mode === 'sign-in') {
        await signInWithEmail(email, password)
        onAuthenticated()
        return
      }

      const { needsEmailConfirmation } = await signUpWithEmail(email, password)
      if (needsEmailConfirmation) {
        setInfo(
          'Account created. Check your email to confirm, then sign in.',
        )
        setMode('sign-in')
        setPassword('')
        return
      }
      onAuthenticated()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="password-gate">
      <form className="password-card" onSubmit={handleSubmit}>
        <h1>Ghost Diving</h1>
        <p>
          {mode === 'sign-in'
            ? 'Sign in to view dive logs. Only the admin can add or edit.'
            : 'Create an account to browse and search dive logs (read-only).'}
        </p>

        <div className="auth-mode-tabs" role="tablist" aria-label="Auth mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sign-in'}
            className={mode === 'sign-in' ? 'is-active' : undefined}
            onClick={() => {
              setMode('sign-in')
              setError(null)
              setInfo(null)
            }}
          >
            Sign in
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sign-up'}
            className={mode === 'sign-up' ? 'is-active' : undefined}
            onClick={() => {
              setMode('sign-up')
              setError(null)
              setInfo(null)
            }}
          >
            Sign up
          </button>
        </div>

        <label>
          Email
          <input
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </label>

        <label>
          Password
          <input
            type="password"
            autoComplete={
              mode === 'sign-in' ? 'current-password' : 'new-password'
            }
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={6}
          />
        </label>

        {error && <p className="password-error">{error}</p>}
        {info && <p className="password-info">{info}</p>}

        <button type="submit" className="btn-primary" disabled={busy}>
          {busy
            ? mode === 'sign-in'
              ? 'Signing in…'
              : 'Creating account…'
            : mode === 'sign-in'
              ? 'Sign in'
              : 'Create account'}
        </button>
      </form>
    </div>
  )
}
