/** Rough underwater size estimate for a spotted ghost net. */
export type GhostNetSize = 'small' | 'medium' | 'large' | 'huge'

export const GHOST_NET_SIZES: GhostNetSize[] = [
  'small',
  'medium',
  'large',
  'huge',
]

export type GhostNetReport = {
  id: string
  lat: number
  lng: number
  /** Date the net was found / reported. */
  date: string
  size: GhostNetSize
  notes: string
  /** Storage paths (Supabase) or data URLs (local). Max 1. */
  photoPaths: string[]
  createdAt: string
  updatedAt: string
}

export type GhostNetReportInput = Omit<
  GhostNetReport,
  'id' | 'createdAt' | 'updatedAt'
> & {
  id?: string
}

export const MAX_PHOTOS_PER_NET = 1
