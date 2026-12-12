import { useState, type FormEvent } from 'react'
import { unlockWithSitePassword } from '../auth/siteAuth'
import { useLocale } from '../i18n/LocaleContext'

type PasswordGateProps = {
  onUnlocked: () => void
}

export function PasswordGate({ onUnlocked }: PasswordGateProps) {
  const { locale, toggleLocale, t } = useLocale()
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await unlockWithSitePassword(password)
      onUnlocked()
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t('incorrectPassword'),
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="password-gate">
      <form className="password-card" onSubmit={handleSubmit}>
        <div className="password-card-top">
          <h1>{t('unlockTitle')}</h1>
          <button
            type="button"
            className="icon-btn lang-btn lang-btn-dark"
            aria-label={t('langAria')}
            onClick={toggleLocale}
          >
            {locale === 'en' ? t('langSwitchToZh') : t('langSwitchToEn')}
          </button>
        </div>
        <p>{t('unlockHint')}</p>
        <label>
          {t('sitePassword')}
          <input
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoFocus
          />
        </label>
        {error && <p className="password-error">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? t('checking') : t('unlock')}
        </button>
      </form>
    </div>
  )
}
