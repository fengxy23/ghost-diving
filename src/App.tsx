import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HongKongMap } from './components/HongKongMap'
import {
  ActivityForm,
  type ActivityDraft,
} from './components/ActivityForm'
import { AuthGate } from './components/AuthGate'
import {
  getAuthUser,
  getSession,
  isAdminEmail,
  isSupabaseConfigured,
  lockSite,
} from './auth/siteAuth'
import { useLocale } from './i18n/LocaleContext'
import { downloadActivitiesCsv } from './export/activityCsv'
import { activityStore } from './storage'
import type { DiveActivity, DiveActivityInput } from './types/activity'
import './App.css'

/** Auto sign-out after this much idle time (Supabase mode only). */
const IDLE_LOCK_MS = 30 * 60 * 1000

function App() {
  const { t } = useLocale()
  const supabaseMode = isSupabaseConfigured()
  const [authReady, setAuthReady] = useState(!supabaseMode)
  const [unlocked, setUnlocked] = useState(!supabaseMode)
  const [canEdit, setCanEdit] = useState(!supabaseMode)
  const [activities, setActivities] = useState<DiveActivity[]>([])
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<ActivityDraft | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const idleTimerRef = useRef<number | null>(null)

  const syncAuthUser = useCallback(async () => {
    if (!supabaseMode) {
      setCanEdit(true)
      return
    }
    const user = await getAuthUser()
    setCanEdit(isAdminEmail(user?.email))
  }, [supabaseMode])

  const handleSignOut = useCallback(async () => {
    if (supabaseMode) {
      await lockSite()
    }
    setUnlocked(false)
    setCanEdit(false)
    setActivities([])
    setDraft(null)
    setQuery('')
  }, [supabaseMode])

  const bumpIdleTimer = useCallback(() => {
    if (!supabaseMode || !unlocked) return
    if (idleTimerRef.current != null) {
      window.clearTimeout(idleTimerRef.current)
    }
    idleTimerRef.current = window.setTimeout(() => {
      void handleSignOut()
    }, IDLE_LOCK_MS)
  }, [supabaseMode, unlocked, handleSignOut])

  useEffect(() => {
    if (!supabaseMode || !unlocked) {
      if (idleTimerRef.current != null) {
        window.clearTimeout(idleTimerRef.current)
        idleTimerRef.current = null
      }
      return
    }

    bumpIdleTimer()
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'] as const
    const onActivity = () => bumpIdleTimer()
    for (const event of events) {
      window.addEventListener(event, onActivity, { passive: true })
    }
    return () => {
      for (const event of events) {
        window.removeEventListener(event, onActivity)
      }
      if (idleTimerRef.current != null) {
        window.clearTimeout(idleTimerRef.current)
      }
    }
  }, [supabaseMode, unlocked, bumpIdleTimer])

  useEffect(() => {
    if (!supabaseMode) return
    let cancelled = false
    void (async () => {
      try {
        const session = await getSession()
        if (cancelled) return
        if (session) {
          setUnlocked(true)
          await syncAuthUser()
        } else {
          setUnlocked(false)
          setCanEdit(false)
        }
      } catch {
        if (!cancelled) {
          setUnlocked(false)
          setCanEdit(false)
        }
      } finally {
        if (!cancelled) setAuthReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [supabaseMode, syncAuthUser])

  const refresh = useCallback(async () => {
    try {
      const list = await activityStore.list()
      setActivities(list)
      setLoadError(null)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t('loadFailed'))
    }
  }, [t])

  useEffect(() => {
    if (!unlocked) return
    void refresh()
  }, [unlocked, refresh])

  const visibleActivities = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return activities
    return activities.filter((a) => {
      const haystack = [
        a.date,
        a.people,
        a.current,
        a.weather,
        a.notes,
        String(a.waterTempC ?? ''),
        String(a.visibilityM ?? ''),
        String(a.netKg),
        String(a.debrisKg),
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }, [activities, query])

  function handleMapClick(lat: number, lng: number) {
    if (!canEdit) return
    // While a log sheet is open, tapping the map relocates that draft
    // instead of starting a brand-new empty form.
    setDraft((current) =>
      current ? { ...current, lat, lng } : { lat, lng },
    )
  }

  function handleMarkerClick(activity: DiveActivity) {
    setDraft({ lat: activity.lat, lng: activity.lng, activity })
  }

  function handleDraftLocationChange(lat: number, lng: number) {
    setDraft((current) => (current ? { ...current, lat, lng } : current))
  }

  async function handleSave(input: DiveActivityInput) {
    if (!canEdit) {
      throw new Error('Only the admin can add or edit logs')
    }
    await activityStore.upsert(input)
    await refresh()
  }

  async function handleDelete(id: string) {
    if (!canEdit) {
      throw new Error('Only the admin can delete logs')
    }
    await activityStore.remove(id)
    await refresh()
  }

  function handleExportLogs() {
    if (!canEdit) return
    downloadActivitiesCsv(activities)
  }

  async function handleAuthenticated() {
    await syncAuthUser()
    setUnlocked(true)
  }

  if (!authReady) {
    return (
      <div className="app app-loading">
        <p>{t('loading')}</p>
      </div>
    )
  }

  if (supabaseMode && !unlocked) {
    return <AuthGate onAuthenticated={handleAuthenticated} />
  }

  return (
    <div className="app">
      <main className="app-map">
        {loadError && (
          <p className="map-load-error" role="alert">
            {loadError}
          </p>
        )}
        <HongKongMap
          activities={visibleActivities}
          onMapClick={handleMapClick}
          onMarkerClick={handleMarkerClick}
          query={query}
          onQueryChange={setQuery}
          canEdit={canEdit}
          activityOpen={Boolean(draft)}
          draftLocation={
            draft
              ? {
                  lat: draft.lat,
                  lng: draft.lng,
                  activityId: draft.activity?.id ?? null,
                }
              : null
          }
          onDraftLocationChange={
            canEdit && draft ? handleDraftLocationChange : undefined
          }
          onDismissActivity={() => setDraft(null)}
          onExportLogs={canEdit ? handleExportLogs : undefined}
          onSignOut={supabaseMode ? handleSignOut : undefined}
        />
        {draft && (
          <>
            {/* Visual dim only — keep map interactive so admin can drag/tap to relocate. */}
            <div className="activity-backdrop" aria-hidden />
            <ActivityForm
              draft={draft}
              readOnly={!canEdit}
              onLocationChange={
                canEdit ? handleDraftLocationChange : undefined
              }
              onSave={handleSave}
              onDelete={
                canEdit && draft.activity ? handleDelete : undefined
              }
              onClose={() => setDraft(null)}
            />
          </>
        )}
      </main>
    </div>
  )
}

export default App
