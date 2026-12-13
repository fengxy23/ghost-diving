import { useEffect, useState, type FormEvent } from 'react'
import type { DiveActivity, DiveActivityInput } from '../types/activity'

export type ActivityDraft = {
  lat: number
  lng: number
  activity?: DiveActivity
}

type ActivityFormProps = {
  draft: ActivityDraft
  onSave: (input: DiveActivityInput) => Promise<void>
  onDelete?: (id: string) => Promise<void>
  onClose: () => void
  /** When true, fields are view-only (no save/delete). */
  readOnly?: boolean
}

function todayIsoDate(): string {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function parseOptionalNumber(value: string): number | null {
  const trimmed = value.trim()
  if (!trimmed) return null
  const n = Number(trimmed)
  return Number.isFinite(n) ? n : null
}

function parseRequiredNumber(value: string, fallback = 0): number {
  const n = Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function ActivityForm({
  draft,
  onSave,
  onDelete,
  onClose,
  readOnly = false,
}: ActivityFormProps) {
  const existing = draft.activity
  const isEdit = Boolean(existing)

  const [date, setDate] = useState(existing?.date ?? todayIsoDate())
  const [people, setPeople] = useState(existing?.people ?? '')
  const [waterTempC, setWaterTempC] = useState(
    existing?.waterTempC != null ? String(existing.waterTempC) : '',
  )
  const [current, setCurrent] = useState(existing?.current ?? '')
  const [visibilityM, setVisibilityM] = useState(
    existing?.visibilityM != null ? String(existing.visibilityM) : '',
  )
  const [weather, setWeather] = useState(existing?.weather ?? '')
  const [netKg, setNetKg] = useState(
    existing ? String(existing.netKg) : '0',
  )
  const [debrisKg, setDebrisKg] = useState(
    existing ? String(existing.debrisKg) : '0',
  )
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setDate(existing?.date ?? todayIsoDate())
    setPeople(existing?.people ?? '')
    setWaterTempC(
      existing?.waterTempC != null ? String(existing.waterTempC) : '',
    )
    setCurrent(existing?.current ?? '')
    setVisibilityM(
      existing?.visibilityM != null ? String(existing.visibilityM) : '',
    )
    setWeather(existing?.weather ?? '')
    setNetKg(existing ? String(existing.netKg) : '0')
    setDebrisKg(existing ? String(existing.debrisKg) : '0')
    setNotes(existing?.notes ?? '')
    setError(null)
  }, [existing, draft.lat, draft.lng])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (readOnly) return
    setSaving(true)
    setError(null)
    try {
      await onSave({
        id: existing?.id,
        lat: draft.lat,
        lng: draft.lng,
        date,
        people: people.trim(),
        waterTempC: parseOptionalNumber(waterTempC),
        current: current.trim(),
        visibilityM: parseOptionalNumber(visibilityM),
        weather: weather.trim(),
        netKg: parseRequiredNumber(netKg, 0),
        debrisKg: parseRequiredNumber(debrisKg, 0),
        notes: notes.trim(),
      })
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save')
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (readOnly || !existing || !onDelete) return
    if (!window.confirm('Delete this dive activity?')) return
    setSaving(true)
    setError(null)
    try {
      await onDelete(existing.id)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="activity-sheet" role="dialog" aria-modal="true">
      <div className="activity-sheet-handle" aria-hidden />
      <header className="activity-sheet-header">
        <div>
          <h2>
            {readOnly
              ? 'Dive log'
              : isEdit
                ? 'Edit dive log'
                : 'New dive log'}
          </h2>
          <p className="activity-coords">
            {draft.lat.toFixed(5)}, {draft.lng.toFixed(5)}
            {readOnly ? ' · view only' : ''}
          </p>
        </div>
        <button
          type="button"
          className="activity-close"
          onClick={onClose}
          aria-label="Close"
        >
          ×
        </button>
      </header>

      <form className="activity-form" onSubmit={handleSubmit}>
        <label>
          Date
          <input
            type="date"
            required
            value={date}
            disabled={readOnly}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label>
          People
          <input
            type="text"
            placeholder="Team members"
            value={people}
            disabled={readOnly}
            onChange={(e) => setPeople(e.target.value)}
          />
        </label>

        <fieldset className="activity-fieldset" disabled={readOnly}>
          <legend>Water conditions</legend>
          <div className="activity-row">
            <label>
              Temp (°C)
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={waterTempC}
                onChange={(e) => setWaterTempC(e.target.value)}
              />
            </label>
            <label>
              Visibility (m)
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                value={visibilityM}
                onChange={(e) => setVisibilityM(e.target.value)}
              />
            </label>
          </div>
          <label>
            Current
            <input
              type="text"
              placeholder="None / mild / strong…"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
        </fieldset>

        <label>
          Weather
          <input
            type="text"
            placeholder="Sunny, cloudy, wind…"
            value={weather}
            disabled={readOnly}
            onChange={(e) => setWeather(e.target.value)}
          />
        </label>

        <fieldset className="activity-fieldset" disabled={readOnly}>
          <legend>Collected</legend>
          <div className="activity-row">
            <label>
              Ghost net (kg)
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                required
                value={netKg}
                onChange={(e) => setNetKg(e.target.value)}
              />
            </label>
            <label>
              Other debris (kg)
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                required
                value={debrisKg}
                onChange={(e) => setDebrisKg(e.target.value)}
              />
            </label>
          </div>
        </fieldset>

        <label>
          Notes
          <textarea
            rows={3}
            placeholder="Free-text comments"
            value={notes}
            disabled={readOnly}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        {error && <p className="activity-error">{error}</p>}

        <div className="activity-actions">
          {readOnly ? (
            <button type="button" className="btn-primary" onClick={onClose}>
              Close
            </button>
          ) : (
            <>
              {isEdit && onDelete && (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={handleDelete}
                  disabled={saving}
                >
                  Delete
                </button>
              )}
              <button type="button" className="btn-secondary" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            </>
          )}
        </div>
      </form>
    </div>
  )
}
