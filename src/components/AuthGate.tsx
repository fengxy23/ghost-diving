import { useState, type FormEvent } from 'react'
import {
  signInWithAccessPassword,
  type AccessRole,
} from '../auth/siteAuth'
import { useLocale } from '../i18n/LocaleContext'

type AuthGateProps = {
  onAuthenticated: () => void
}

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const { t, toggleLocale } = useLocale()
  const [role, setRole] = useState<AccessRole>('visitor')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await signInWithAccessPassword(role, password)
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
        <p>{t('authAccessLead')}</p>

        <div className="auth-mode-tabs" role="tablist" aria-label={t('authRoleAria')}>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'visitor'}
            className={role === 'visitor' ? 'is-active' : undefined}
            onClick={() => {
              setRole('visitor')
              setError(null)
              setPassword('')
            }}
          >
            {t('viewer')}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={role === 'admin'}
            className={role === 'admin' ? 'is-active' : undefined}
            onClick={() => {
              setRole('admin')
              setError(null)
              setPassword('')
            }}
          >
            {t('admin')}
          </button>
        </div>

        <label>
          {role === 'admin' ? t('authAdminPassword') : t('authVisitorPassword')}
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={1}
            autoFocus
          />
        </label>

        {error && <p className="password-error">{error}</p>}

        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? t('authSigningIn') : t('authEnter')}
        </button>
      </form>
    </div>
  )
}
