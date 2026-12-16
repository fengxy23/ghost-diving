import { getSupabase } from '../lib/supabase'
import { deleteAllGhostNetPhotos } from '../photos/ghostNetPhotos'
import type {
  GhostNetReport,
  GhostNetReportInput,
  GhostNetSize,
} from '../types/ghostNet'
import { GHOST_NET_SIZES, MAX_PHOTOS_PER_NET } from '../types/ghostNet'
import type { GhostNetStore } from './ghostNetStore'

type GhostNetRow = {
  id: string
  lat: number
  lng: number
  date: string
  size: string
  notes: string
  photo_paths?: string[] | null
  created_at: string
  updated_at: string
}

function normalizeSize(value: string): GhostNetSize {
  return (GHOST_NET_SIZES as string[]).includes(value)
    ? (value as GhostNetSize)
    : 'medium'
}

function rowToReport(row: GhostNetRow): GhostNetReport {
  return {
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    date: row.date,
    size: normalizeSize(row.size),
    notes: row.notes ?? '',
    photoPaths: Array.isArray(row.photo_paths)
      ? row.photo_paths.slice(0, MAX_PHOTOS_PER_NET)
      : [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export const supabaseGhostNetStore: GhostNetStore = {
  async list() {
    const { data, error } = await getSupabase()
      .from('ghost_net_reports')
      .select('*')
      .order('date', { ascending: false })

    if (error) throw new Error(error.message)
    return ((data ?? []) as GhostNetRow[]).map(rowToReport)
  },

  async get(id) {
    const { data, error } = await getSupabase()
      .from('ghost_net_reports')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) throw new Error(error.message)
    return data ? rowToReport(data as GhostNetRow) : null
  },

  async upsert(input: GhostNetReportInput) {
    const photoPaths = (input.photoPaths ?? []).slice(0, MAX_PHOTOS_PER_NET)
    const payload = {
      lat: input.lat,
      lng: input.lng,
      date: input.date,
      size: input.size,
      notes: input.notes,
      photo_paths: photoPaths,
    }

    if (input.id) {
      const { data: updated, error: updateError } = await getSupabase()
        .from('ghost_net_reports')
        .update(payload)
        .eq('id', input.id)
        .select('*')
        .maybeSingle()

      if (updateError) throw new Error(updateError.message)
      if (updated) return rowToReport(updated as GhostNetRow)

      const { data, error } = await getSupabase()
        .from('ghost_net_reports')
        .insert({ id: input.id, ...payload })
        .select('*')
        .single()

      if (error) throw new Error(error.message)
      return rowToReport(data as GhostNetRow)
    }

    const { data, error } = await getSupabase()
      .from('ghost_net_reports')
      .insert(payload)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return rowToReport(data as GhostNetRow)
  },

  async remove(id) {
    const existing = await this.get(id)
    const { error } = await getSupabase()
      .from('ghost_net_reports')
      .delete()
      .eq('id', id)
    if (error) throw new Error(error.message)
    try {
      await deleteAllGhostNetPhotos(id, existing?.photoPaths ?? [])
    } catch {
      /* best-effort */
    }
  },
}
