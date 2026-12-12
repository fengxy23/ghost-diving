import { getSupabase } from '../lib/supabase'
import type { DiveActivity, DiveActivityInput } from '../types/activity'
import type { ActivityStore } from './activityStore'

type ActivityRow = {
  id: string
  lat: number
  lng: number
  date: string
  people: string
  water_temp_c: number | null
  current: string
  visibility_m: number | null
  weather: string
  net_kg: number
  debris_kg: number
  notes: string
  created_at: string
  updated_at: string
}

function rowToActivity(row: ActivityRow): DiveActivity {
  return {
    id: row.id,
    lat: row.lat,
    lng: row.lng,
    date: row.date,
    people: row.people ?? '',
    waterTempC: row.water_temp_c,
    current: row.current ?? '',
    visibilityM: row.visibility_m,
    weather: row.weather ?? '',
    netKg: row.net_kg ?? 0,
    debrisKg: row.debris_kg ?? 0,
    notes: row.notes ?? '',
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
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

export const supabaseActivityStore: ActivityStore = {
  async list() {
    const { data, error } = await getSupabase()
      .from('activities')
      .select('*')
      .order('date', { ascending: false })

    if (error) throw new Error(error.message)
    return ((data ?? []) as ActivityRow[]).map(rowToActivity)
  },

  async get(id) {
    const { data, error } = await getSupabase()
      .from('activities')
      .select('*')
      .eq('id', id)
      .maybeSingle()

    if (error) throw new Error(error.message)
    return data ? rowToActivity(data as ActivityRow) : null
  },

  async upsert(input: DiveActivityInput) {
    const payload = {
      lat: input.lat,
      lng: input.lng,
      date: input.date,
      people: input.people,
      water_temp_c: input.waterTempC,
      current: input.current,
      visibility_m: input.visibilityM,
      weather: input.weather,
      net_kg: input.netKg,
      debris_kg: input.debrisKg,
      notes: input.notes,
    }

    if (input.id) {
      const { data, error } = await getSupabase()
        .from('activities')
        .update(payload)
        .eq('id', input.id)
        .select('*')
        .single()

      if (error) throw new Error(error.message)
      return rowToActivity(data as ActivityRow)
    }

    const { data, error } = await getSupabase()
      .from('activities')
      .insert(payload)
      .select('*')
      .single()

    if (error) throw new Error(error.message)
    return rowToActivity(data as ActivityRow)
  },

  async remove(id) {
    const { error } = await getSupabase().from('activities').delete().eq('id', id)
    if (error) throw new Error(error.message)
  },

  async search(query) {
    return (await this.list()).filter((a) => matchesQuery(a, query))
  },
}
