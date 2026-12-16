import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import {
  deleteGhostNetPhoto,
  resolveGhostNetPhotoUrl,
  uploadGhostNetPhoto,
} from '../photos/ghostNetPhotos'
import { assertAllowedPhotoFile } from '../photos/compress'
import type {
  GhostNetReport,
  GhostNetReportInput,
  GhostNetSize,
} from '../types/ghostNet'
import { GHOST_NET_SIZES, MAX_PHOTOS_PER_NET } from '../types/ghostNet'
import { BottomSheet } from './BottomSheet'

export type GhostNetDraft = {
  lat: number
  lng: number
  report?: GhostNetReport
}

type GhostNetFormProps = {
  draft: GhostNetDraft
  onSave: (input: GhostNetReportInput) => Promise<void>
  onDelete?: (id: string) => Promise<void>
  onClose: () => void
  onLocationChange?: (lat: number, lng: number) => void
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
  path: string | null
  previewUrl: string
  busy?: boolean
}

function todayIsoDate(): string {
  const d = new Date()
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

function createClientId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `net-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function sizeLabelKey(size: GhostNetSize): `netSize_${GhostNetSize}` {
  return `netSize_${size}`
}

export function GhostNetForm({
  draft,
  onSave,
  onDelete,
  onClose,
  onLocationChange,
}: GhostNetFormProps) {
  const { t } = useLocale()
  const existing = draft.report
  const isEdit = Boolean(existing)
  const fileInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [date, setDate] = useState(existing?.date ?? todayIsoDate())
  const [size, setSize] = useState<GhostNetSize>(existing?.size ?? 'medium')
  const [latInput, setLatInput] = useState(formatCoord(draft.lat))
  const [lngInput, setLngInput] = useState(formatCoord(draft.lng))
  const [notes, setNotes] = useState(existing?.notes ?? '')
  const [photos, setPhotos] = useState<PhotoDraft[]>([])
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [reportId] = useState(() => existing?.id ?? createClientId())
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const initialPathsRef = useRef<string[]>(existing?.photoPaths ?? [])

  useEffect(() => {
    setLatInput(formatCoord(draft.lat))
    setLngInput(formatCoord(draft.lng))
  }, [draft.lat, draft.lng])

  useEffect(() => {
    setDate(existing?.date ?? todayIsoDate())
    setSize(existing?.size ?? 'medium')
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
          const previewUrl = await resolveGhostNetPhotoUrl(path)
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
  }, [existing])

  function commitCoordFields() {
    if (!onLocationChange) return
    const lat = parseCoord(latInput)
    const lng = parseCoord(lngInput)
    if (lat == null || lng == null) {
      setError(t('locationInvalid'))
      setLatInput(formatCoord(draft.lat))
      setLngInput(formatCoord(draft.lng))
      return
    }
    setError(null)
    onLocationChange(lat, lng)
  }

  async function handleAddFile(fileList: FileList | null) {
    if (!fileList?.length) return
    const file = fileList[0]
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (photos.length >= MAX_PHOTOS_PER_NET) {
      setError(t('netPhotosMax'))
      return
    }

    try {
      assertAllowedPhotoFile(file)
    } catch (err) {
      setError(err instanceof Error ? err.message : t('photosInvalid'))
      return
    }

    const key = `pending-${Date.now()}`
    const previewUrl = URL.createObjectURL(file)
    setPhotos([{ key, path: null, previewUrl, busy: true }])
    setError(null)

    try {
      const path = await uploadGhostNetPhoto(reportId, file)
      setPhotos([{ key: path, path, previewUrl, busy: false }])
    } catch (err) {
      URL.revokeObjectURL(previewUrl)
      setPhotos([])
      setError(
        err instanceof Error ? err.message : t('photosUploadFailed'),
      )
    }
  }

  async function handleRemovePhoto(photo: PhotoDraft) {
    if (photo.previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(photo.previewUrl)
    }
    if (photo.path && !photo.path.startsWith('data:')) {
      try {
        await deleteGhostNetPhoto(photo.path)
      } catch {
        /* continue */
      }
    }
    setPhotos([])
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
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
        .slice(0, MAX_PHOTOS_PER_NET)

      const removed = initialPathsRef.current.filter(
        (path) => !photoPaths.includes(path),
      )
      for (const path of removed) {
        try {
          await deleteGhostNetPhoto(path)
        } catch {
          /* continue */
        }
      }

      const lat = parseCoord(latInput) ?? draft.lat
      const lng = parseCoord(lngInput) ?? draft.lng

      await onSave({
        id: reportId,
        lat,
        lng,
        date,
        size,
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
    if (!existing || !onDelete) return
    if (!window.confirm(t('netDeleteConfirm'))) return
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
          await deleteGhostNetPhoto(photo.path)
        } catch {
          /* ignore */
        }
      }
    }
  }

  async function handleCancel() {
    await discardUnsavedUploads()
    onClose()
  }

  const canAddPhoto = photos.length < MAX_PHOTOS_PER_NET

  return (
    <BottomSheet className="activity-sheet net-report-sheet" initialRatio={1}>
      <div role="dialog" aria-modal="true" className="sheet-dialog-body">
        <header className="activity-sheet-header">
          <div>
            <h2>{isEdit ? t('editNetReport') : t('newNetReport')}</h2>
            <p className="activity-coords">
              {formatCoord(draft.lat)}, {formatCoord(draft.lng)}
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

        <form className="activity-form" onSubmit={(e) => void handleSubmit(e)}>
          <fieldset className="activity-fieldset">
            <legend>{t('location')}</legend>
            <p className="activity-location-hint">{t('locationRelocateHint')}</p>
            <div className="activity-row">
              <label>
                {t('latitude')}
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.00001"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  onBlur={commitCoordFields}
                />
              </label>
              <label>
                {t('longitude')}
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.00001"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  onBlur={commitCoordFields}
                />
              </label>
            </div>
          </fieldset>

          <label>
            {t('netFoundDate')}
            <input
              type="date"
              value={date}
              required
              onChange={(e) => setDate(e.target.value)}
            />
          </label>

          <fieldset className="activity-fieldset">
            <legend>{t('netSize')}</legend>
            <p className="activity-location-hint">{t('netSizeHint')}</p>
            <div className="net-size-options" role="radiogroup" aria-label={t('netSize')}>
              {GHOST_NET_SIZES.map((value) => (
                <label key={value} className="net-size-option">
                  <input
                    type="radio"
                    name="net-size"
                    value={value}
                    checked={size === value}
                    onChange={() => setSize(value)}
                  />
                  <span>{t(sizeLabelKey(value))}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="activity-photos">
            <div className="activity-photos-head">
              <span>{t('photos')}</span>
              <span className="activity-photos-meta">
                {photos.length}/{MAX_PHOTOS_PER_NET}
                {` · ${t('netPhotosHint')}`}
              </span>
            </div>

            {photos.length > 0 && (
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
                        <span className="activity-photo-busy">
                          {t('photosProcessing')}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="activity-photo-remove"
                      onClick={() => void handleRemovePhoto(photo)}
                      aria-label={t('photosRemove')}
                      disabled={photo.busy}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {canAddPhoto && (
              <>
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif,.jpg,.jpeg,.png,.webp"
                  className="activity-photo-input"
                  onChange={(e) => void handleAddFile(e.target.files)}
                />
                <label
                  htmlFor={fileInputId}
                  className="btn-secondary activity-photo-add"
                >
                  {t('photosAdd')}
                </label>
              </>
            )}
          </div>

          <label>
            {t('notes')}
            <textarea
              rows={3}
              placeholder={t('netNotesPlaceholder')}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>

          {error && <p className="activity-error">{error}</p>}

          <div className="activity-actions">
            {isEdit && onDelete && (
              <button
                type="button"
                className="btn-danger"
                onClick={() => void handleDelete()}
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
