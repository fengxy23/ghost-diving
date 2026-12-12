import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HongKongMap } from './components/HongKongMap'
import {
  ActivityForm,
  type ActivityDraft,
} from './components/ActivityForm'
import { PasswordGate } from './components/PasswordGate'
import {
  getSession,
  isSupabaseConfigured,
  lockSite,
} from './auth/siteAuth'
import { useLocale } from './i18n/LocaleContext'
import { activityStore } from './storage'
import type { DiveActivity, DiveActivityInput } from './types/activity'
import './App.css'

/** Auto lock after this much idle time (Supabase mode only). */
const IDLE_LOCK_MS = 30 * 60 * 1000

function App() {
  const { locale, toggleLocale, t } = useLocale()
  const supabaseMode = isSupabaseConfigured()
  const [authReady, setAuthReady] = useState(!supabaseMode)
  const [unlocked, setUnlocked] = useState(!supabaseMode)
  const [activities, setActivities] = useState<DiveActivity[]>([])
  const [query, setQuery] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [draft, setDraft] = useState<ActivityDraft | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const idleTimerRef = useRef<number | null>(null)

  const handleLock = useCallback(async () => {
    if (supabaseMode) {
      await lockSite()
    }
    setUnlocked(false)
    setActivities([])
    setDraft(null)
    setSearchOpen(false)
    setQuery('')
  }, [supabaseMode])

  const bumpIdleTimer = useCallback(() => {
    if (!supabaseMode || !unlocked) return
    if (idleTimerRef.current != null) {
      window.clearTimeout(idleTimerRef.current)
    }
    idleTimerRef.current = window.setTimeout(() => {
      void handleLock()
    }, IDLE_LOCK_MS)
  }, [supabaseMode, unlocked, handleLock])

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
        if (!cancelled) setUnlocked(Boolean(session))
      } catch {
        if (!cancelled) setUnlocked(false)
      } finally {
        if (!cancelled) setAuthReady(true)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [supabaseMode])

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

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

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
    setDraft({ lat, lng })
  }

  function handleMarkerClick(activity: DiveActivity) {
    setDraft({ lat: activity.lat, lng: activity.lng, activity })
  }

  async function handleSave(input: DiveActivityInput) {
    await activityStore.upsert(input)
    await refresh()
  }

  async function handleDelete(id: string) {
    await activityStore.remove(id)
    await refresh()
  }

  if (!authReady) {
    return (
      <div className="app app-loading">
        <p>{t('loading')}</p>
      </div>
    )
  }

  if (supabaseMode && !unlocked) {
    return <PasswordGate onUnlocked={() => setUnlocked(true)} />
  }

  const filterActive = query.trim().length > 0

  return (
    <div className="app app-map-only">
      <main className="app-map">
        <div className="map-fab-stack map-fab-stack-left">
          <button
            type="button"
            className={`map-fab${searchOpen || filterActive ? ' is-on' : ''}`}
            aria-expanded={searchOpen}
            aria-label={t('searchAria')}
            onClick={() => setSearchOpen((v) => !v)}
          >
            {t('search')}
          </button>
          <button
            type="button"
            className="map-fab"
            aria-label={t('langAria')}
            onClick={toggleLocale}
          >
            {locale === 'en' ? t('langSwitchToZh') : t('langSwitchToEn')}
          </button>
        </div>

        {searchOpen && (
          <div className="map-search-panel">
            <label className="map-search-field">
              <span className="visually-hidden">{t('searchAria')}</span>
              <input
                ref={searchInputRef}
                type="search"
                placeholder={t('searchPlaceholder')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <p className="map-search-count">
              {visibleActivities.length}
              {filterActive ? ` / ${activities.length}` : ''} {t('logs')}
            </p>
            {filterActive && (
              <button
                type="button"
                className="map-fab map-fab-inline"
                onClick={() => setQuery('')}
              >
                {t('clearSearch')}
              </button>
            )}
            <button
              type="button"
              className="map-fab map-fab-inline"
              aria-label={t('closeSearch')}
              onClick={() => setSearchOpen(false)}
            >
              ×
            </button>
          </div>
        )}

        {loadError && <p className="map-error">{loadError}</p>}

        <HongKongMap
          activities={visibleActivities}
          onMapClick={handleMapClick}
          onMarkerClick={handleMarkerClick}
        />

        {draft && (
          <>
            <button
              type="button"
              className="activity-backdrop"
              aria-label={t('closeForm')}
              onClick={() => setDraft(null)}
            />
            <ActivityForm
              draft={draft}
              onSave={handleSave}
              onDelete={draft.activity ? handleDelete : undefined}
              onClose={() => setDraft(null)}
            />
          </>
        )}
      </main>
    </div>
  )
}

export default App
