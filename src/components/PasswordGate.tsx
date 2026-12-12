import { useState, type FormEvent } from 'react'
import { unlockWithSitePassword } from '../auth/siteAuth'

type PasswordGateProps = {
  onUnlocked: () => void
}

export function PasswordGate({ onUnlocked }: PasswordGateProps) {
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
      setError(err instanceof Error ? err.message : 'Incorrect password')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="password-gate">
      <form className="password-card" onSubmit={handleSubmit}>
        <h1>Ghost Diving</h1>
        <p>Enter the team password to open the map and logs.</p>
        <label>
          Site password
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
          {busy ? 'Checking…' : 'Unlock'}
        </button>
      </form>
    </div>
  )
}
