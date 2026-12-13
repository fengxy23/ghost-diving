import { useState, type FormEvent } from 'react'
import { signInWithEmail, signUpWithEmail } from '../auth/siteAuth'
import { useLocale } from '../i18n/LocaleContext'

type AuthGateProps = {
  onAuthenticated: () => void
}

type AuthMode = 'sign-in' | 'sign-up'

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const { t, toggleLocale } = useLocale()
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
        <div className="auth-card-top">
          <h1>{t('brand')}</h1>
          <button
            type="button"
            className="auth-lang-btn"
            aria-label={t('langSwitchAria')}
            onClick={toggleLocale}
          >
            {t('langSwitch')}
          </button>
        </div>
        <p>
          {mode === 'sign-in' ? t('authSignInLead') : t('authSignUpLead')}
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
            {t('authSignIn')}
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
            {t('authSignUp')}
          </button>
        </div>

        <label>
          {t('authEmail')}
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
          {t('authPassword')}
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
              ? t('authSigningIn')
              : t('authCreating')
            : mode === 'sign-in'
              ? t('authSignIn')
              : t('authCreateAccount')}
        </button>
      </form>
    </div>
  )
}
