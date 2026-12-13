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

/**
 * Dive areas that can differ in “now” conditions (air temp / recent rain).
 * Multi-day wind & PSR from HKO remain territory-wide (see WeatherPanel copy).
 * (Regional OCF station forecasts are not usable from the browser: no CORS.)
 */
export type DiveArea = {
  id: string
  labelEn: string
  labelZh: string
  /** Preferred air-temp places in rhrread (en + tc names). */
  airTempPlaces: string[]
  /** hourlyRainfall.php station names. */
  rainStations: string[]
  /** rhrread district rainfall places (en + tc). */
  rainDistricts: string[]
  defaultTideStation: string
}

export const DIVE_AREAS: DiveArea[] = [
  {
    id: 'sai-kung',
    labelEn: 'Sai Kung',
    labelZh: '西貢',
    airTempPlaces: ['Sai Kung', '西貢', 'Tseung Kwan O', '將軍澳'],
    rainStations: ['Sai Kung', 'Kau Sai Chau', '西貢', '滘西洲'],
    rainDistricts: ['Sai Kung', '西貢'],
    defaultTideStation: 'TMW',
  },
  {
    id: 'cheung-chau',
    labelEn: 'Cheung Chau',
    labelZh: '長洲',
    airTempPlaces: ['Cheung Chau', '長洲'],
    rainStations: ['Cheung Chau', '長洲'],
    rainDistricts: ['Islands District', '離島區', '離島'],
    defaultTideStation: 'CCH',
  },
  {
    id: 'clear-water-bay',
    labelEn: 'Clear Water Bay / TKO',
    labelZh: '清水灣／將軍澳',
    airTempPlaces: ['Tseung Kwan O', '將軍澳', 'Sai Kung', '西貢'],
    rainStations: ['Tseung Kwan O', 'Sai Kung', '將軍澳', '西貢'],
    rainDistricts: ['Sai Kung', '西貢'],
    defaultTideStation: 'TMW',
  },
  {
    id: 'waglan',
    labelEn: 'Waglan / SE waters',
    labelZh: '橫瀾／東南水域',
    airTempPlaces: ['Stanley', '赤柱', 'Wong Chuk Hang', '黃竹坑'],
    rainStations: ['Stanley', 'Wong Chuk Hang', '赤柱', '黃竹坑'],
    rainDistricts: ['Southern District', '南區', 'Eastern District', '東區'],
    defaultTideStation: 'WAG',
  },
  {
    id: 'lantau-north',
    labelEn: 'North Lantau / Airport',
    labelZh: '大嶼山北／機場',
    airTempPlaces: ['Chek Lap Kok', '赤鱲角', 'Tsing Yi', '青衣'],
    rainStations: ['Hong Kong International Airport', 'Chek Lap Kok', '香港國際機場', '赤鱲角'],
    rainDistricts: ['Islands District', '離島區', '離島', 'Tsuen Wan', '荃灣'],
    defaultTideStation: 'CLK',
  },
]

export function getDiveArea(id: string): DiveArea {
  return DIVE_AREAS.find((a) => a.id === id) ?? DIVE_AREAS[0]
}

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

export type AreaNowConditions = {
  diveAreaId: string
  airTempC: number | null
  airTempPlace: string | null
  /** Past-hour rain at a nearby automatic station, if available. */
  stationRainMm: number | null
  stationRainPlace: string | null
  /** District bulletin rainfall (max mm in past hour). */
  districtRainMm: number | null
  districtRainPlace: string | null
}

export type WeatherBundle = {
  updatedAt: string
  generalSituation: string
  todaySummary: string
  outlook: string
  /** Territory-wide sea temperature reference from HKO (often North Point). */
  seaTempC: number | null
  seaTempPlace: string | null
  warningTips: string[]
  /** Site-flavoured “now” readings for the selected dive area. */
  areaNow: AreaNowConditions
  /** Calendar date in HKT (YYYY-MM-DD) used as “today”. */
  todayDate: string
  /**
   * Conditions for HKT today. After HKO’s midday 9-day update, `fnd` often
   * starts tomorrow — we then build today from the local forecast + observations.
   */
  today: DayForecast
  /** Next days from the 9-day feed after today (up to 7). */
  upcomingDays: DayForecast[]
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
  rainfall?: {
    data: Array<{
      place: string
      max?: number
      min?: number
      main?: string
    }>
  }
  icon?: number[]
  specialWxTips?: string[]
  updateTime: string
}

type HourlyRainfallResponse = {
  hourlyRainfall?: Array<{
    automaticWeatherStation: string
    automaticWeatherStationID: string
    value: string
    unit: string
  }>
}

function ymdFromHko(date: string): string {
  // YYYYMMDD → YYYY-MM-DD
  return `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** Current calendar date in Hong Kong (UTC+8), YYYY-MM-DD. */
export function hktTodayYmd(now = new Date()): string {
  const hkt = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  return `${hkt.getUTCFullYear()}-${pad2(hkt.getUTCMonth() + 1)}-${pad2(hkt.getUTCDate())}`
}

function hktWeekdayName(ymd: string, lang: HkoLang): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const utc = new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
  return utc.toLocaleDateString(lang === 'tc' ? 'zh-HK' : 'en-HK', {
    weekday: 'long',
    timeZone: 'UTC',
  })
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

function pickByPlaceNames<T extends { place: string }>(
  list: T[],
  prefer: string[],
): T | null {
  for (const name of prefer) {
    const hit = list.find(
      (d) => d.place === name || d.place.includes(name) || name.includes(d.place),
    )
    if (hit) return hit
  }
  return null
}

function pickAirTemp(
  rhr: RhrResponse,
  prefer: string[],
): { value: number | null; place: string | null } {
  const list = rhr.temperature?.data ?? []
  const hit = pickByPlaceNames(list, prefer)
  if (hit) return { value: hit.value, place: hit.place }
  const fallback = pickByPlaceNames(list, [
    'Hong Kong Observatory',
    '香港天文台',
    "King's Park",
    '京士柏',
  ])
  if (fallback) return { value: fallback.value, place: fallback.place }
  const first = list[0]
  return first
    ? { value: first.value, place: first.place }
    : { value: null, place: null }
}

function pickDistrictRain(
  rhr: RhrResponse,
  prefer: string[],
): { mm: number | null; place: string | null } {
  const list = rhr.rainfall?.data ?? []
  const hit = pickByPlaceNames(list, prefer)
  if (!hit) return { mm: null, place: null }
  const mm = hit.max ?? hit.min
  return {
    mm: typeof mm === 'number' && Number.isFinite(mm) ? mm : null,
    place: hit.place,
  }
}

function pickStationRain(
  hourly: HourlyRainfallResponse,
  prefer: string[],
): { mm: number | null; place: string | null } {
  const list = hourly.hourlyRainfall ?? []
  for (const name of prefer) {
    const hit = list.find(
      (d) =>
        d.automaticWeatherStation === name ||
        d.automaticWeatherStation.includes(name) ||
        name.includes(d.automaticWeatherStation),
    )
    if (!hit) continue
    if (hit.value === 'Trace' || hit.value === '微量') {
      return { mm: 0, place: hit.automaticWeatherStation }
    }
    const mm = Number(hit.value)
    if (!Number.isFinite(mm)) continue
    return { mm, place: hit.automaticWeatherStation }
  }
  return { mm: null, place: null }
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
  diveAreaId: string,
  days: number,
): string {
  return `${lang}|${tideStation}|${diveAreaId}|${days}`
}

async function loadWeatherBundle(options: {
  lang: HkoLang
  tideStation: string
  diveAreaId: string
  days: number
}): Promise<WeatherBundle> {
  const lang = options.lang
  const dayCount = options.days
  const area = getDiveArea(options.diveAreaId)
  const now = new Date()
  // HKO times are HKT (UTC+8)
  const hkt = new Date(now.getTime() + 8 * 60 * 60 * 1000)
  const year = hkt.getUTCFullYear()
  const month = hkt.getUTCMonth() + 1

  const nextMonthDate = new Date(Date.UTC(year, month, 1)) // month is 1-based → next month day 1
  const needNextMonth = hkt.getUTCDate() + dayCount > 28

  const [fnd, flw, rhr, hourlyRain, tidesThis, tidesNext] = await Promise.all([
    fetchJson<FndResponse>(`${WEATHER_URL}?dataType=fnd&lang=${lang}`),
    fetchJson<FlwResponse>(`${WEATHER_URL}?dataType=flw&lang=${lang}`),
    fetchJson<RhrResponse>(`${WEATHER_URL}?dataType=rhrread&lang=${lang}`),
    fetchJson<HourlyRainfallResponse>(
      `https://data.weather.gov.hk/weatherAPI/opendata/hourlyRainfall.php?lang=${lang}`,
    ).catch(() => ({ hourlyRainfall: [] }) as HourlyRainfallResponse),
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

  const air = pickAirTemp(rhr, area.airTempPlaces)
  const stationRain = pickStationRain(hourlyRain, area.rainStations)
  const districtRain = pickDistrictRain(rhr, area.rainDistricts)
  const todayDate = hktTodayYmd(now)

  function tidesForYmd(ymd: string): TideExtreme[] {
    const yyyy = Number(ymd.slice(0, 4))
    const mm = Number(ymd.slice(5, 7))
    const dd = Number(ymd.slice(8, 10))
    const tideMap =
      yyyy === year && mm === month
        ? tidesThis
        : yyyy === nextMonthDate.getUTCFullYear() &&
            mm === nextMonthDate.getUTCMonth() + 1
          ? tidesNext
          : tidesThis
    return tideMap.get(dd) ?? []
  }

  const fndDays: DayForecast[] = (fnd.weatherForecast ?? []).map((d) => {
    const date = ymdFromHko(d.forecastDate)
    return {
      date,
      week: d.week,
      weather: d.forecastWeather,
      wind: d.forecastWind,
      maxTempC: d.forecastMaxtemp.value,
      minTempC: d.forecastMintemp.value,
      rainChance: d.PSR,
      icon: d.ForecastIcon,
      tides: tidesForYmd(date),
    }
  })

  const todayFromFnd = fndDays.find((d) => d.date === todayDate) ?? null
  const upcomingDays = fndDays
    .filter((d) => d.date > todayDate)
    .slice(0, dayCount)

  const today: DayForecast = todayFromFnd ?? {
    date: todayDate,
    week: hktWeekdayName(todayDate, lang),
    weather: flw.forecastDesc?.trim() || (lang === 'tc' ? '今日天氣見上方簡報' : 'See briefing above for today'),
    // Local forecast text already includes wind; keep field short for the card.
    wind:
      lang === 'tc'
        ? '詳見上方全港展望'
        : 'See Hong Kong outlook above',
    maxTempC: air.value ?? fndDays[0]?.maxTempC ?? 0,
    minTempC: air.value ?? fndDays[0]?.minTempC ?? 0,
    rainChance:
      stationRain.mm != null && stationRain.mm > 0
        ? lang === 'tc'
          ? '附近有雨'
          : 'Rain nearby'
        : lang === 'tc'
          ? '見現況雨量'
          : 'See area rain above',
    icon: rhr.icon?.[0] ?? fndDays[0]?.icon ?? 50,
    tides: tidesForYmd(todayDate),
  }

  return {
    updatedAt: fnd.updateTime || flw.updateTime || rhr.updateTime,
    generalSituation: fnd.generalSituation ?? '',
    todaySummary: flw.forecastDesc ?? '',
    outlook: flw.outlook ?? '',
    seaTempC: fnd.seaTemp?.value ?? null,
    seaTempPlace: fnd.seaTemp?.place ?? null,
    warningTips: rhr.specialWxTips ?? [],
    areaNow: {
      diveAreaId: area.id,
      airTempC: air.value,
      airTempPlace: air.place,
      stationRainMm: stationRain.mm,
      stationRainPlace: stationRain.place,
      districtRainMm: districtRain.mm,
      districtRainPlace: districtRain.place,
    },
    todayDate,
    today,
    upcomingDays,
  }
}

export async function fetchWeatherBundle(options: {
  lang: HkoLang
  tideStation: string
  diveAreaId: string
  days?: number
}): Promise<WeatherBundle> {
  const lang = options.lang
  const dayCount = options.days ?? 7
  const diveAreaId = options.diveAreaId
  const key = weatherCacheKey(lang, options.tideStation, diveAreaId, dayCount)
  const cached = weatherCache.get(key)
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data
  }

  const pending = weatherInflight.get(key)
  if (pending) return pending

  const request = loadWeatherBundle({
    lang,
    tideStation: options.tideStation,
    diveAreaId,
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
