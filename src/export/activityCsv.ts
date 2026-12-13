import type { DiveActivity } from '../types/activity'

/** Escape one CSV field for Excel-friendly UTF-8 CSV. */
function csvField(value: string | number | null | undefined): string {
  if (value == null) return ''
  const raw = String(value)
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`
  }
  return raw
}

function stampForFilename(d = new Date()): string {
  const yyyy = d.getFullYear()
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${yyyy}${mm}${dd}`
}

/**
 * Build a CSV string Excel can open (UTF-8 with BOM).
 * Photos are not embedded — count + paths only (Drive remains the archive).
 */
export function activitiesToCsv(activities: DiveActivity[]): string {
  const header = [
    'id',
    'date',
    'lat',
    'lng',
    'people',
    'water_temp_c',
    'visibility_m',
    'current',
    'weather',
    'ghost_net_kg',
    'other_debris_kg',
    'notes',
    'photo_count',
    'photo_paths',
    'created_at',
    'updated_at',
  ]

  const sorted = [...activities].sort((a, b) => {
    const byDate = b.date.localeCompare(a.date)
    if (byDate !== 0) return byDate
    return b.updatedAt.localeCompare(a.updatedAt)
  })

  const rows = sorted.map((a) =>
    [
      a.id,
      a.date,
      a.lat,
      a.lng,
      a.people,
      a.waterTempC,
      a.visibilityM,
      a.current,
      a.weather,
      a.netKg,
      a.debrisKg,
      a.notes,
      a.photoPaths.length,
      a.photoPaths.join('; '),
      a.createdAt,
      a.updatedAt,
    ]
      .map(csvField)
      .join(','),
  )

  // BOM helps Excel on Windows recognize UTF-8 (Chinese notes/people).
  return `\uFEFF${[header.join(','), ...rows].join('\r\n')}\r\n`
}

export function downloadActivitiesCsv(activities: DiveActivity[]): void {
  const csv = activitiesToCsv(activities)
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `ghost-diving-logs-${stampForFilename()}.csv`
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
