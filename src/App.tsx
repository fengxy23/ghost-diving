import { useCallback, useEffect, useMemo, useState } from 'react'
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
import { activityStore } from './storage'
import type { DiveActivity, DiveActivityInput } from './types/activity'
import './App.css'

function App() {
  const supabaseMode = isSupabaseConfigured()
  const [authReady, setAuthReady] = useState(!supabaseMode)
  const [unlocked, setUnlocked] = useState(!supabaseMode)
  const [activities, setActivities] = useState<DiveActivity[]>([])
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<ActivityDraft | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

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
      setLoadError(err instanceof Error ? err.message : 'Failed to load logs')
    }
  }, [])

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

  async function handleLock() {
    await lockSite()
    setUnlocked(false)
    setActivities([])
    setDraft(null)
  }

  if (!authReady) {
    return (
      <div className="app app-loading">
        <p>Loading…</p>
      </div>
    )
  }

  if (supabaseMode && !unlocked) {
    return <PasswordGate onUnlocked={() => setUnlocked(true)} />
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-top">
          <div>
            <h1>Ghost Diving</h1>
            <p>
              Hong Kong dive sites — tap map to log
              {!supabaseMode && ' (local storage)'}
            </p>
          </div>
          <div className="app-header-actions">
            <span className="activity-count">
              {visibleActivities.length}
              {query.trim() ? ` / ${activities.length}` : ''} logs
            </span>
            {supabaseMode && (
              <button type="button" className="lock-btn" onClick={handleLock}>
                Lock
              </button>
            )}
          </div>
        </div>
        <label className="search-field">
          <span className="visually-hidden">Search activities</span>
          <input
            type="search"
            placeholder="Search date, people, weather, notes…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {loadError && <p className="header-error">{loadError}</p>}
      </header>

      <main className="app-map">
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
              aria-label="Close form"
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
