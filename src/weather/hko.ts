/** Hong Kong Observatory open data — no API key, CORS allow-all. */

const WEATHER_URL = 'https://data.weather.gov.hk/weatherAPI/opendata/weather.php'
const OPENDATA_URL =
  'https://data.weather.gov.hk/weatherAPI/opendata/opendata.php'

export type HkoLang = 'en' | 'tc'

export type TideStation = {
  code: string
  labelEn: string
  labelZh: string
}

/** Tide gauges useful for common HK dive waters. */
export const TIDE_STATIONS: TideStation[] = [
  { code: 'CCH', labelEn: 'Cheung Chau', labelZh: '長洲' },
  { code: 'WAG', labelEn: 'Waglan Island', labelZh: '橫瀾島' },
  { code: 'TMW', labelEn: 'Tai Miu Wan (Sai Kung)', labelZh: '大廟灣（西貢）' },
  { code: 'QUB', labelEn: 'Quarry Bay', labelZh: '鰂魚涌' },
  { code: 'TPK', labelEn: 'Tai Po Kau', labelZh: '大埔滘' },
  { code: 'CLK', labelEn: 'Chek Lap Kok', labelZh: '赤鱲角' },
]

export type TideExtreme = {
  time: string // HHMM
  heightM: number
  kind: 'high' | 'low'
}

export type DayForecast = {
  date: string // YYYY-MM-DD
  week: string
  weather: string
  wind: string
  maxTempC: number
  minTempC: number
  rainChance: string
  icon: number
  tides: TideExtreme[]
}

export type WeatherBundle = {
  updatedAt: string
  generalSituation: string
  todaySummary: string
  outlook: string
  airTempC: number | null
  airTempPlace: string | null
  seaTempC: number | null
  seaTempPlace: string | null
  warningTips: string[]
  days: DayForecast[]
}

type ValueUnit = { value: number; unit: string }

type FndDay = {
  forecastDate: string
  week: string
  forecastWind: string
  forecastWeather: string
  forecastMaxtemp: ValueUnit
  forecastMintemp: ValueUnit
  ForecastIcon: number
  PSR: string
}

type FndResponse = {
  generalSituation: string
  weatherForecast: FndDay[]
  updateTime: string
  seaTemp?: { place: string; value: number; unit: string }
}

type FlwResponse = {
  forecastDesc: string
  outlook: string
  updateTime: string
}

type RhrResponse = {
  temperature?: { data: Array<{ place: string; value: number }> }
  specialWxTips?: string[]
  updateTime: string
}

function ymdFromHko(date: string): string {
  // YYYYMMDD → YYYY-MM-DD
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`
}

function formatTideTime(hhmm: string): string {
  if (!hhmm || hhmm.length < 3) return hhmm
  const padded = hhmm.padStart(4, '0')
  return `${padded.slice(0, 2)}:${padded.slice(2, 4)}`
}

export function formatTideTimeDisplay(hhmm: string): string {
  return formatTideTime(hhmm)
}

function parseTideDayRow(row: string[]): TideExtreme[] {
  // fields: Month, Date, Time, Height, Time, Height, Time, Height, Time, Height
  const pairs: Array<{ time: string; heightM: number }> = []
  for (let i = 2; i + 1 < row.length; i += 2) {
    const time = (row[i] ?? '').trim()
    const heightRaw = (row[i + 1] ?? '').trim()
    if (!time || !heightRaw) continue
    const heightM = Number(heightRaw)
    if (!Number.isFinite(heightM)) continue
    pairs.push({ time, heightM })
  }
  if (pairs.length === 0) return []

  const heights = pairs.map((p) => p.heightM)
  const max = Math.max(...heights)
  const min = Math.min(...heights)
  const span = max - min

  return pairs
    .map((p) => {
      let kind: 'high' | 'low'
      if (span < 0.05) {
        kind = p.heightM >= (max + min) / 2 ? 'high' : 'low'
      } else if (p.heightM >= max - 0.05) {
        kind = 'high'
      } else if (p.heightM <= min + 0.05) {
        kind = 'low'
      } else {
        // Mid-extremes: treat relative to midpoint
        kind = p.heightM >= (max + min) / 2 ? 'high' : 'low'
      }
      return { time: p.time, heightM: p.heightM, kind }
    })
    .sort((a, b) => a.time.localeCompare(b.time))
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Weather request failed (${res.status})`)
  return (await res.json()) as T
}

export async function fetchTideMonth(
  station: string,
  year: number,
  month: number,
  lang: HkoLang,
): Promise<Map<number, TideExtreme[]>> {
  const mm = String(month).padStart(2, '0')
  const url =
    `${OPENDATA_URL}?dataType=HLT&lang=${lang}&rformat=json` +
    `&station=${encodeURIComponent(station)}&year=${year}&month=${mm}`
  const json = await fetchJson<{ data: string[][] }>(url)
  const byDay = new Map<number, TideExtreme[]>()
  for (const row of json.data ?? []) {
    const day = Number(row[1])
    if (!Number.isFinite(day)) continue
    byDay.set(day, parseTideDayRow(row))
  }
  return byDay
}

function pickAirTemp(rhr: RhrResponse): {
  value: number | null
  place: string | null
} {
  const list = rhr.temperature?.data ?? []
  const prefer = [
    'Hong Kong Observatory',
    '香港天文台',
    'Sai Kung',
    '西貢',
    'Cheung Chau',
    '長洲',
    "King's Park",
    '京士柏',
  ]
  for (const name of prefer) {
    const hit = list.find((d) => d.place === name)
    if (hit) return { value: hit.value, place: hit.place }
  }
  const first = list[0]
  return first
    ? { value: first.value, place: first.place }
    : { value: null, place: null }
}

/** Soft client cache — HKO publishes no rate limit; avoid repeat hits on reopen. */
const WEATHER_CACHE_TTL_MS = 15 * 60 * 1000

type WeatherCacheEntry = {
  expiresAt: number
  data: WeatherBundle
}

const weatherCache = new Map<string, WeatherCacheEntry>()
const weatherInflight = new Map<string, Promise<WeatherBundle>>()

function weatherCacheKey(
  lang: HkoLang,
  tideStation: string,
  days: number,
): string {
  return `${lang}|${tideStation}|${days}`
}

async function loadWeatherBundle(options: {
  lang: HkoLang
  tideStation: string
  days: number
}): Promise<WeatherBundle> {
  const lang = options.lang
  const dayCount = options.days
  const now = new Date()
  // HKO times are HKT (UTC+8)
  const hkt = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  const year = hkt.getUTCFullYear()
  const month = hkt.getUTCMonth() + 1

  const nextMonthDate = new Date(Date.UTC(year, month, 1)) // month is 1-based → next month day 1
  const needNextMonth = hkt.getUTCDate() + dayCount > 28

  const [fnd, flw, rhr, tidesThis, tidesNext] = await Promise.all([
    fetchJson<FndResponse>(`${WEATHER_URL}?dataType=fnd&lang=${lang}`),
    fetchJson<FlwResponse>(`${WEATHER_URL}?dataType=flw&lang=${lang}`),
    fetchJson<RhrResponse>(`${WEATHER_URL}?dataType=rhrread&lang=${lang}`),
    fetchTideMonth(options.tideStation, year, month, lang),
    needNextMonth
      ? fetchTideMonth(
          options.tideStation,
          nextMonthDate.getUTCFullYear(),
          nextMonthDate.getUTCMonth() + 1,
          lang,
        )
      : Promise.resolve(new Map<number, TideExtreme[]>()),
  ])

  const air = pickAirTemp(rhr)
  const forecast = (fnd.weatherForecast ?? []).slice(0, dayCount)

  const days: DayForecast[] = forecast.map((d) => {
    const yyyy = Number(d.forecastDate.slice(0, 4))
    const mm = Number(d.forecastDate.slice(4, 6))
    const dd = Number(d.forecastDate.slice(6, 8))
    const tideMap =
      yyyy === year && mm === month
        ? tidesThis
        : yyyy === nextMonthDate.getUTCFullYear() &&
            mm === nextMonthDate.getUTCMonth() + 1
          ? tidesNext
          : tidesThis
    return {
      date: ymdFromHko(d.forecastDate),
      week: d.week,
      weather: d.forecastWeather,
      wind: d.forecastWind,
      maxTempC: d.forecastMaxtemp.value,
      minTempC: d.forecastMintemp.value,
      rainChance: d.PSR,
      icon: d.ForecastIcon,
      tides: tideMap.get(dd) ?? [],
    }
  })

  return {
    updatedAt: fnd.updateTime || flw.updateTime || rhr.updateTime,
    generalSituation: fnd.generalSituation ?? '',
    todaySummary: flw.forecastDesc ?? '',
    outlook: flw.outlook ?? '',
    airTempC: air.value,
    airTempPlace: air.place,
    seaTempC: fnd.seaTemp?.value ?? null,
    seaTempPlace: fnd.seaTemp?.place ?? null,
    warningTips: rhr.specialWxTips ?? [],
    days,
  }
}

export async function fetchWeatherBundle(options: {
  lang: HkoLang
  tideStation: string
  days?: number
}): Promise<WeatherBundle> {
  const lang = options.lang
  const dayCount = options.days ?? 7
  const key = weatherCacheKey(lang, options.tideStation, dayCount)
  const cached = weatherCache.get(key)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data
  }

  const pending = weatherInflight.get(key)
  if (pending) return pending

  const request = loadWeatherBundle({
    lang,
    tideStation: options.tideStation,
    days: dayCount,
  })
    .then((data) => {
      weatherCache.set(key, {
        expiresAt: Date.now() + WEATHER_CACHE_TTL_MS,
        data,
      })
      return data
    })
    .finally(() => {
      weatherInflight.delete(key)
    })

  weatherInflight.set(key, request)
  return request
}

function rainLevel(psr: string): 0 | 1 | 2 {
  const p = psr.trim().toLowerCase()
  if (
    p === 'high' ||
    p === 'medium high' ||
    p === '高' ||
    p === '中高' ||
    p.includes('high')
  ) {
    return 2
  }
  if (p === 'medium' || p === '中') return 1
  return 0
}

/** Max Beaufort force mentioned in an HKO wind string (en or tc). */
function maxWindForce(wind: string): number {
  let max = 0
  for (const m of wind.matchAll(/\bforce\s*(\d{1,2})\b/gi)) {
    max = Math.max(max, Number(m[1]))
  }
  // e.g. 東北風四至五級、間中六級、六級
  for (const m of wind.matchAll(/([一二三四五六七八九十两兩\d]{1,3})\s*級/g)) {
    max = Math.max(max, chineseNumeralToInt(m[1]))
  }
  return max
}

function chineseNumeralToInt(raw: string): number {
  const map: Record<string, number> = {
    一: 1,
    二: 2,
    两: 2,
    兩: 2,
    三: 3,
    四: 4,
    五: 5,
    六: 6,
    七: 7,
    八: 8,
    九: 9,
    十: 10,
  }
  if (/^\d+$/.test(raw)) return Number(raw)
  if (raw === '十') return 10
  if (raw.length === 2 && raw[0] === '十') return 10 + (map[raw[1]] ?? 0)
  if (raw.length === 2 && raw[1] === '十') return (map[raw[0]] ?? 0) * 10
  // 四至五 → take digits present; caller already matched single token — handle 四至五 outside
  let best = 0
  for (const ch of raw) {
    if (map[ch] != null) best = Math.max(best, map[ch])
  }
  return best
}

/** Rough dive-condition cue from rain probability + wind text. */
export function diveCueFromDay(
  day: DayForecast,
): 'good' | 'caution' | 'poor' {
  // Also scan ranges like 四至五級 / 五至六級
  const rangeForces = [
    ...day.wind.matchAll(
      /([一二三四五六七八九十两兩\d]+)\s*至\s*([一二三四五六七八九十两兩\d]+)\s*級/g,
    ),
  ].flatMap((m) => [chineseNumeralToInt(m[1]), chineseNumeralToInt(m[2])])
  const force = Math.max(maxWindForce(day.wind), ...rangeForces, 0)
  const rain = rainLevel(day.rainChance)

  if (force >= 6 || rain >= 2) return 'poor'
  if (force >= 5 || rain >= 1) return 'caution'
  return 'good'
}

export function weatherIconUrl(icon: number): string {
  return `https://www.hko.gov.hk/images/HKOWxIconOutline/pic${icon}.png`
}
