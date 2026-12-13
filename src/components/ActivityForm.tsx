import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import {
  deleteActivityPhoto,
  resolvePhotoUrl,
  uploadActivityPhoto,
} from '../photos/activityPhotos'
import {
  assertAllowedPhotoFile,
  MAX_PHOTOS_PER_ACTIVITY,
} from '../photos/compress'
import type { DiveActivity, DiveActivityInput } from '../types/activity'
import { BottomSheet } from './BottomSheet'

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
  /** Admin: update draft coordinates from lat/lng fields. */
  onLocationChange?: (lat: number, lng: number) => void
  /** When true, fields are view-only (no save/delete). */
  readOnly?: boolean
}

function formatCoord(n: number): string {
  return n.toFixed(5)
}

function parseCoord(value: string): number | null {
  const n = Number(value.trim())
  return Number.isFinite(n) ? n : null
}

type PhotoDraft = {
  key: string
  /** Final storage path / data URL once ready. */
  path: string | null
  previewUrl: string
  /** True while compressing / uploading a newly picked file. */
  busy?: boolean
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

function createClientId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `act-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export function ActivityForm({
  draft,
  onSave,
  onDelete,
  onClose,
  onLocationChange,
  readOnly = false,
}: ActivityFormProps) {
  const { t } = useLocale()
  const existing = draft.activity
  const isEdit = Boolean(existing)
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [date, setDate] = useState(existing?.date ?? todayIsoDate())
  const [people, setPeople] = useState(existing?.people ?? '')
  const [latInput, setLatInput] = useState(formatCoord(draft.lat))
  const [lngInput, setLngInput] = useState(formatCoord(draft.lng))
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
  const [photos, setPhotos] = useState<PhotoDraft[]>([])
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [activityId] = useState(() => existing?.id ?? createClientId())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const initialPathsRef = useRef<string[]>(existing?.photoPaths ?? [])
  const existingId = existing?.id

  // Keep coordinate fields in sync when the map pin moves.
  useEffect(() => {
    setLatInput(formatCoord(draft.lat))
    setLngInput(formatCoord(draft.lng))
  }, [draft.lat, draft.lng])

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
    setLightboxUrl(null)
    initialPathsRef.current = existing?.photoPaths ?? []

    let cancelled = false
    const paths = existing?.photoPaths ?? []
    void (async () => {
      const next: PhotoDraft[] = []
      for (const path of paths) {
        try {
          const previewUrl = await resolvePhotoUrl(path)
          if (cancelled) return
          next.push({ key: path, path, previewUrl })
        } catch {
          if (cancelled) return
          next.push({ key: path, path, previewUrl: '' })
        }
      }
      if (!cancelled) setPhotos(next)
    })()

    return () => {
      cancelled = true
    }
  }, [existingId, existing])

  function commitCoordInputs(nextLat: string, nextLng: string) {
    const lat = parseCoord(nextLat)
    const lng = parseCoord(nextLng)
    if (lat == null || lng == null) {
      setError(t('locationInvalid'))
      return
    }
    // Soft HK bounds — warn but still allow fine tweaks near the edge.
    if (lat < 22.05 || lat > 22.65 || lng < 113.7 || lng > 114.55) {
      setError(t('locationOutOfRange'))
    } else {
      setError(null)
    }
    onLocationChange?.(lat, lng)
  }

  async function handleAddFiles(fileList: FileList | null) {
    if (readOnly || !fileList?.length) return
    setError(null)

    const remaining = MAX_PHOTOS_PER_ACTIVITY - photos.length
    if (remaining <= 0) {
      setError(t('photosMax'))
      return
    }

    const picked = Array.from(fileList).slice(0, remaining)
    for (const file of picked) {
      try {
        assertAllowedPhotoFile(file)
      } catch (err) {
        setError(err instanceof Error ? err.message : t('photosInvalid'))
        continue
      }

      const key = `new-${createClientId()}`
      const localPreview = URL.createObjectURL(file)
      setPhotos((prev) => [
        ...prev,
        { key, path: null, previewUrl: localPreview, busy: true },
      ])

      try {
        const path = await uploadActivityPhoto(activityId, file)
        setPhotos((prev) =>
          prev.map((p) =>
            p.key === key
              ? { key: path, path, previewUrl: localPreview, busy: false }
              : p,
          ),
        )
      } catch (err) {
        URL.revokeObjectURL(localPreview)
        setPhotos((prev) => prev.filter((p) => p.key !== key))
        setError(err instanceof Error ? err.message : t('photosUploadFailed'))
      }
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  async function handleRemovePhoto(photo: PhotoDraft) {
    if (readOnly) return
    setPhotos((prev) => prev.filter((p) => p.key !== photo.key))
    if (photo.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(photo.previewUrl)
    }
    // Defer Storage delete of previously saved paths until Save,
    // so Cancel can keep them. Brand-new uploads can be cleaned now.
    if (
      photo.path &&
      !initialPathsRef.current.includes(photo.path) &&
      !photo.path.startsWith('data:')
    ) {
      try {
        await deleteActivityPhoto(photo.path)
      } catch {
        /* ignore orphan cleanup failure */
      }
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (readOnly) return
    if (photos.some((p) => p.busy || !p.path)) {
      setError(t('photosStillProcessing'))
      return
    }

    setSaving(true)
    setError(null)
    try {
      const photoPaths = photos
        .map((p) => p.path)
        .filter((p): p is string => Boolean(p))
        .slice(0, MAX_PHOTOS_PER_ACTIVITY)

      const removed = initialPathsRef.current.filter(
        (path) => !photoPaths.includes(path),
      )
      for (const path of removed) {
        try {
          await deleteActivityPhoto(path)
        } catch {
          /* continue saving even if a file delete fails */
        }
      }

      const lat = parseCoord(latInput) ?? draft.lat
      const lng = parseCoord(lngInput) ?? draft.lng

      await onSave({
        id: activityId,
        lat,
        lng,
        date,
        people: people.trim(),
        waterTempC: parseOptionalNumber(waterTempC),
        current: current.trim(),
        visibilityM: parseOptionalNumber(visibilityM),
        weather: weather.trim(),
        netKg: parseRequiredNumber(netKg, 0),
        debrisKg: parseRequiredNumber(debrisKg, 0),
        notes: notes.trim(),
        photoPaths,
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
    if (!window.confirm(t('deleteConfirm'))) return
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

  async function discardUnsavedUploads() {
    const keep = new Set(initialPathsRef.current)
    for (const photo of photos) {
      if (photo.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(photo.previewUrl)
      }
      if (photo.path && !keep.has(photo.path) && !photo.path.startsWith('data:')) {
        try {
          await deleteActivityPhoto(photo.path)
        } catch {
          /* ignore */
        }
      }
    }
  }

  async function handleCancel() {
    if (!readOnly) await discardUnsavedUploads()
    onClose()
  }

  const canAddMore = !readOnly && photos.length < MAX_PHOTOS_PER_ACTIVITY

  return (
    <BottomSheet
      className="activity-sheet"
      initialSnap={readOnly ? 'mid' : 'peek'}
    >
      <div role="dialog" aria-modal="true" className="sheet-dialog-body">
      <header className="activity-sheet-header">
        <div>
          <h2>
            {readOnly
              ? t('diveLog')
              : isEdit
                ? t('editDiveLog')
                : t('newDiveLog')}
          </h2>
          <p className="activity-coords">
            {formatCoord(draft.lat)}, {formatCoord(draft.lng)}
            {readOnly ? ` · ${t('viewOnly')}` : ''}
          </p>
        </div>
        <button
          type="button"
          className="activity-close"
          onClick={() => void handleCancel()}
          aria-label={t('close')}
        >
          ×
        </button>
      </header>

      <form className="activity-form" onSubmit={handleSubmit}>
        <fieldset className="activity-fieldset" disabled={readOnly}>
          <legend>{t('location')}</legend>
          {!readOnly && (
            <p className="activity-location-hint">{t('locationRelocateHint')}</p>
          )}
          <div className="activity-row">
            <label>
              {t('latitude')}
              <input
                type="number"
                inputMode="decimal"
                step="0.00001"
                value={latInput}
                readOnly={readOnly}
                onChange={(e) => setLatInput(e.target.value)}
                onBlur={() => {
                  if (!readOnly) commitCoordInputs(latInput, lngInput)
                }}
              />
            </label>
            <label>
              {t('longitude')}
              <input
                type="number"
                inputMode="decimal"
                step="0.00001"
                value={lngInput}
                readOnly={readOnly}
                onChange={(e) => setLngInput(e.target.value)}
                onBlur={() => {
                  if (!readOnly) commitCoordInputs(latInput, lngInput)
                }}
              />
            </label>
          </div>
        </fieldset>

        <label>
          {t('date')}
          <input
            type="date"
            required
            value={date}
            disabled={readOnly}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>

        <label>
          {t('people')}
          <input
            type="text"
            placeholder={t('peoplePlaceholder')}
            value={people}
            disabled={readOnly}
            onChange={(e) => setPeople(e.target.value)}
          />
        </label>

        <fieldset className="activity-fieldset" disabled={readOnly}>
          <legend>{t('waterConditions')}</legend>
          <div className="activity-row">
            <label>
              {t('tempC')}
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={waterTempC}
                onChange={(e) => setWaterTempC(e.target.value)}
              />
            </label>
            <label>
              {t('visibilityM')}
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
            {t('current')}
            <input
              type="text"
              placeholder={t('currentPlaceholder')}
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
            />
          </label>
        </fieldset>

        <label>
          {t('weather')}
          <input
            type="text"
            placeholder={t('weatherPlaceholder')}
            value={weather}
            disabled={readOnly}
            onChange={(e) => setWeather(e.target.value)}
          />
        </label>

        <fieldset className="activity-fieldset" disabled={readOnly}>
          <legend>{t('collected')}</legend>
          <div className="activity-row">
            <label>
              {t('ghostNetKg')}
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
              {t('otherDebrisKg')}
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

        <div className="activity-photos">
          <div className="activity-photos-head">
            <span>{t('photos')}</span>
            <span className="activity-photos-meta">
              {photos.length}/{MAX_PHOTOS_PER_ACTIVITY}
              {!readOnly ? ` · ${t('photosHint')}` : ''}
            </span>
          </div>

          {photos.length === 0 && readOnly ? (
            <p className="activity-photos-empty">{t('photosNone')}</p>
          ) : (
            <ul className="activity-photo-grid">
              {photos.map((photo) => (
                <li key={photo.key} className="activity-photo-item">
                  <button
                    type="button"
                    className="activity-photo-thumb"
                    disabled={!photo.previewUrl || photo.busy}
                    onClick={() =>
                      photo.previewUrl && setLightboxUrl(photo.previewUrl)
                    }
                    aria-label={t('photosOpen')}
                  >
                    {photo.previewUrl ? (
                      <img src={photo.previewUrl} alt="" />
                    ) : (
                      <span className="activity-photo-missing">?</span>
                    )}
                    {photo.busy && (
                      <span className="activity-photo-busy">{t('photosProcessing')}</span>
                    )}
                  </button>
                  {!readOnly && (
                    <button
                      type="button"
                      className="activity-photo-remove"
                      onClick={() => void handleRemovePhoto(photo)}
                      aria-label={t('photosRemove')}
                      disabled={photo.busy}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}

          {canAddMore && (
            <>
              <input
                ref={fileInputRef}
                id={fileInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp"
                multiple
                className="activity-photo-input"
                onChange={(e) => void handleAddFiles(e.target.files)}
              />
              <label htmlFor={fileInputId} className="btn-secondary activity-photo-add">
                {t('photosAdd')}
              </label>
            </>
          )}
        </div>

        <label>
          {t('notes')}
          <textarea
            rows={3}
            placeholder={t('notesPlaceholder')}
            value={notes}
            disabled={readOnly}
            onChange={(e) => setNotes(e.target.value)}
          />
        </label>

        {error && <p className="activity-error">{error}</p>}

        <div className="activity-actions">
          {readOnly ? (
            <button type="button" className="btn-primary" onClick={onClose}>
              {t('close')}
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
                  {t('delete')}
                </button>
              )}
              <button
                type="button"
                className="btn-secondary"
                onClick={() => void handleCancel()}
              >
                {t('cancel')}
              </button>
              <button type="submit" className="btn-primary" disabled={saving}>
                {saving ? t('saving') : t('save')}
              </button>
            </>
          )}
        </div>
      </form>

      {lightboxUrl && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t('photosOpen')}
        >
          <button
            type="button"
            className="photo-lightbox-backdrop"
            aria-label={t('close')}
            onClick={() => setLightboxUrl(null)}
          />
          <img className="photo-lightbox-img" src={lightboxUrl} alt="" />
          <button
            type="button"
            className="photo-lightbox-close"
            onClick={() => setLightboxUrl(null)}
            aria-label={t('close')}
          >
            ×
          </button>
        </div>
      )}
      </div>
    </BottomSheet>
  )
}
