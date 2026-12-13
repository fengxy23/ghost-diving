import { useCallback, useEffect, useMemo, useState } from 'react'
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
import { activityStore } from './storage'
import type { DiveActivity, DiveActivityInput } from './types/activity'
import './App.css'

function App() {
  const supabaseMode = isSupabaseConfigured()
  const [authReady, setAuthReady] = useState(!supabaseMode)
  const [unlocked, setUnlocked] = useState(!supabaseMode)
  const [canEdit, setCanEdit] = useState(!supabaseMode)
  const [userEmail, setUserEmail] = useState<string | null>(null)
  const [activities, setActivities] = useState<DiveActivity[]>([])
  const [query, setQuery] = useState('')
  const [draft, setDraft] = useState<ActivityDraft | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)

  const syncAuthUser = useCallback(async () => {
    if (!supabaseMode) {
      setCanEdit(true)
      setUserEmail(null)
      return
    }
    const user = await getAuthUser()
    const email = user?.email ?? null
    setUserEmail(email)
    setCanEdit(isAdminEmail(email))
  }, [supabaseMode])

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
          setUserEmail(null)
        }
      } catch {
        if (!cancelled) {
          setUnlocked(false)
          setCanEdit(false)
          setUserEmail(null)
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
    if (!canEdit) return
    setDraft({ lat, lng })
  }

  function handleMarkerClick(activity: DiveActivity) {
    setDraft({ lat: activity.lat, lng: activity.lng, activity })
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

  async function handleLock() {
    await lockSite()
    setUnlocked(false)
    setCanEdit(false)
    setUserEmail(null)
    setActivities([])
    setDraft(null)
  }

  async function handleAuthenticated() {
    await syncAuthUser()
    setUnlocked(true)
  }

  if (!authReady) {
    return (
      <div className="app app-loading">
        <p>Loading…</p>
      </div>
    )
  }

  if (supabaseMode && !unlocked) {
    return <AuthGate onAuthenticated={handleAuthenticated} />
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header-top">
          <div>
            <h1>Ghost Diving</h1>
            <p>
              {supabaseMode
                ? canEdit
                  ? 'Admin — tap map to log'
                  : 'View only — search and open markers'
                : 'Hong Kong dive sites — tap map to log (local storage)'}
            </p>
          </div>
          <div className="app-header-actions">
            <span className="activity-count">
              {visibleActivities.length}
              {query.trim() ? ` / ${activities.length}` : ''} logs
            </span>
            {supabaseMode && (
              <>
                {userEmail && (
                  <span className="user-chip" title={userEmail}>
                    {canEdit ? 'Admin' : 'Viewer'}
                  </span>
                )}
                <button type="button" className="lock-btn" onClick={handleLock}>
                  Sign out
                </button>
              </>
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
              readOnly={!canEdit}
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
