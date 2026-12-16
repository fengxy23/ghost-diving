import { isSupabaseConfigured } from '../lib/supabase'
import type { ActivityStore } from './activityStore'
import type { GhostNetStore } from './ghostNetStore'
import { localActivityStore } from './localActivityStore'
import { localGhostNetStore } from './localGhostNetStore'
import { supabaseActivityStore } from './supabaseActivityStore'
import { supabaseGhostNetStore } from './supabaseGhostNetStore'

/** Uses Supabase when env is set; otherwise localStorage (local-only mode). */
export const activityStore: ActivityStore = isSupabaseConfigured()
  ? supabaseActivityStore
  : localActivityStore

export const ghostNetStore: GhostNetStore = isSupabaseConfigured()
  ? supabaseGhostNetStore
  : localGhostNetStore

export type { ActivityStore } from './activityStore'
export type { GhostNetStore } from './ghostNetStore'
