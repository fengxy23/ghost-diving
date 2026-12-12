import type { DiveActivity, DiveActivityInput } from '../types/activity'

export type ActivityStore = {
  list: () => Promise<DiveActivity[]>
  get: (id: string) => Promise<DiveActivity | null>
  upsert: (input: DiveActivityInput) => Promise<DiveActivity>
  remove: (id: string) => Promise<void>
  search: (query: string) => Promise<DiveActivity[]>
}
