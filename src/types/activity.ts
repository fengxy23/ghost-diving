export type DiveActivity = {
  id: string
  lat: number
  lng: number
  date: string
  people: string
  waterTempC: number | null
  current: string
  visibilityM: number | null
  weather: string
  netKg: number
  debrisKg: number
  notes: string
  createdAt: string
  updatedAt: string
}

export type DiveActivityInput = Omit<
  DiveActivity,
  'id' | 'createdAt' | 'updatedAt'
> & {
  id?: string
}
