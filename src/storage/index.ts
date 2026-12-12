import { isSupabaseConfigured } from '../lib/supabase'
import type { ActivityStore } from './activityStore'
import { localActivityStore } from './localActivityStore'
import { supabaseActivityStore } from './supabaseActivityStore'

/** Uses Supabase when env is set; otherwise localStorage (local-only mode). */
export const activityStore: ActivityStore = isSupabaseConfigured()
  ? supabaseActivityStore
  : localActivityStore

export type { ActivityStore } from './activityStore'
