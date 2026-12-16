import type { GhostNetReport, GhostNetReportInput } from '../types/ghostNet'
import { MAX_PHOTOS_PER_NET } from '../types/ghostNet'
import type { GhostNetStore } from './ghostNetStore'

const STORAGE_KEY = 'ghost-diving-net-reports'

function normalize(report: GhostNetReport): GhostNetReport {
  return {
    ...report,
    photoPaths: Array.isArray(report.photoPaths)
      ? report.photoPaths.slice(0, MAX_PHOTOS_PER_NET)
      : [],
  }
}

function readAll(): GhostNetReport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as GhostNetReport[]
    return Array.isArray(parsed) ? parsed.map(normalize) : []
  } catch {
    return []
  }
}

function writeAll(reports: GhostNetReport[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(reports))
}

function createId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return crypto.randomUUID()
  }
  return `net-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export const localGhostNetStore: GhostNetStore = {
  async list() {
    return readAll().sort((a, b) => b.date.localeCompare(a.date))
  },

  async get(id) {
    return readAll().find((r) => r.id === id) ?? null
  },

  async upsert(input: GhostNetReportInput) {
    const now = new Date().toISOString()
    const all = readAll()
    const existingIndex = input.id
      ? all.findIndex((r) => r.id === input.id)
      : -1

    if (existingIndex >= 0) {
      const existing = all[existingIndex]
      const updated: GhostNetReport = {
        ...existing,
        ...input,
        id: existing.id,
        photoPaths: (input.photoPaths ?? existing.photoPaths ?? []).slice(
          0,
          MAX_PHOTOS_PER_NET,
        ),
        createdAt: existing.createdAt,
        updatedAt: now,
      }
      all[existingIndex] = updated
      writeAll(all)
      return updated
    }

    const created: GhostNetReport = {
      id: input.id ?? createId(),
      lat: input.lat,
      lng: input.lng,
      date: input.date,
      size: input.size,
      notes: input.notes,
      photoPaths: (input.photoPaths ?? []).slice(0, MAX_PHOTOS_PER_NET),
      createdAt: now,
      updatedAt: now,
    }
    all.push(created)
    writeAll(all)
    return created
  },

  async remove(id) {
    writeAll(readAll().filter((r) => r.id !== id))
  },
}
