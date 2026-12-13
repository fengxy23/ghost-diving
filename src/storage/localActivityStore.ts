import type { DiveActivity } from '../types/activity'
import type { ActivityStore } from './activityStore'

const STORAGE_KEY = 'ghost-diving-activities'

function normalize(activity: DiveActivity): DiveActivity {
  return {
    ...activity,
    photoPaths: Array.isArray(activity.photoPaths)
      ? activity.photoPaths.slice(0, 3)
      : [],
  }
}

function readAll(): DiveActivity[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as DiveActivity[]
    return Array.isArray(parsed) ? parsed.map(normalize) : []
  } catch {
    return []
  }
}

function writeAll(activities: DiveActivity[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(activities))
}

function matchesQuery(activity: DiveActivity, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const haystack = [
    activity.date,
    activity.people,
    activity.current,
    activity.weather,
    activity.notes,
    String(activity.waterTempC ?? ''),
    String(activity.visibilityM ?? ''),
    String(activity.netKg),
    String(activity.debrisKg),
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(q)
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `act-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export const localActivityStore: ActivityStore = {
  async list() {
    return readAll().sort((a, b) => b.date.localeCompare(a.date))
  },

  async get(id) {
    return readAll().find((a) => a.id === id) ?? null
  },

  async upsert(input) {
    const now = new Date().toISOString()
    const all = readAll()
    const existingIndex = input.id
      ? all.findIndex((a) => a.id === input.id)
      : -1

    if (existingIndex >= 0) {
      const existing = all[existingIndex]
      const updated: DiveActivity = {
        ...existing,
        ...input,
        id: existing.id,
        photoPaths: (input.photoPaths ?? existing.photoPaths ?? []).slice(0, 3),
        createdAt: existing.createdAt,
        updatedAt: now,
      }
      all[existingIndex] = updated
      writeAll(all)
      return updated
    }

    const created: DiveActivity = {
      id: input.id ?? createId(),
      lat: input.lat,
      lng: input.lng,
      date: input.date,
      people: input.people,
      waterTempC: input.waterTempC,
      current: input.current,
      visibilityM: input.visibilityM,
      weather: input.weather,
      netKg: input.netKg,
      debrisKg: input.debrisKg,
      notes: input.notes,
      photoPaths: (input.photoPaths ?? []).slice(0, 3),
      createdAt: now,
      updatedAt: now,
    }
    all.push(created)
    writeAll(all)
    return created
  },

  async remove(id) {
    writeAll(readAll().filter((a) => a.id !== id))
  },

  async search(query) {
    return (await this.list()).filter((a) => matchesQuery(a, query))
  },
}
