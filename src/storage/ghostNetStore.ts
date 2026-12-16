import type { GhostNetReport, GhostNetReportInput } from '../types/ghostNet'

export type GhostNetStore = {
  list: () => Promise<GhostNetReport[]>
  get: (id: string) => Promise<GhostNetReport | null>
  upsert: (input: GhostNetReportInput) => Promise<GhostNetReport>
  remove: (id: string) => Promise<void>
}
