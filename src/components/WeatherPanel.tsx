import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import {
  DIVE_AREAS,
  TIDE_STATIONS,
  diveCueFromDay,
  fetchWeatherBundle,
  formatTideTimeDisplay,
  getDiveArea,
  weatherIconUrl,
  type DayForecast,
  type WeatherBundle,
} from '../weather/hko'
import { BottomSheet } from './BottomSheet'

const TIDE_STATION_KEY = 'ghost-diving-tide-station'
const DIVE_AREA_KEY = 'ghost-diving-dive-area'

type WeatherPanelProps = {
  onClose: () => void
}

function readTideStation(): string {
  try {
    const stored = localStorage.getItem(TIDE_STATION_KEY)
    if (stored && TIDE_STATIONS.some((s) => s.code === stored)) return stored
  } catch {
    /* ignore */
  }
  return 'TMW'
}

function readDiveAreaId(): string {
  try {
    const stored = localStorage.getItem(DIVE_AREA_KEY)
    if (stored && DIVE_AREAS.some((a) => a.id === stored)) return stored
  } catch {
    /* ignore */
  }
  return 'sai-kung'
}

function formatRainMm(mm: number | null): string {
  if (mm == null) return '—'
  if (mm <= 0) return '0 mm'
  return `${mm} mm`
}

function DayCard({
  day,
  isToday,
}: {
  day: DayForecast
  isToday: boolean
}) {
  const { t, locale } = useLocale()
  const cue = diveCueFromDay(day)
  const cueText =
    cue === 'good'
      ? t('weatherCueGood')
      : cue === 'caution'
        ? t('weatherCueCaution')
        : t('weatherCuePoor')

  return (
    <article className={`wx-day${isToday ? ' is-today' : ''}`}>
      <header className="wx-day-head">
        <img
          className="wx-icon"
          src={weatherIconUrl(day.icon)}
          alt=""
          width={36}
          height={36}
        />
        <div className="wx-day-title">
          <strong>
            {day.week}
            {isToday ? (locale === 'zh-Hant' ? ' · 今天' : ' · Today') : ''}
          </strong>
          <span>{day.date}</span>
        </div>
        <span className={`wx-cue wx-cue-${cue}`}>{cueText}</span>
      </header>

      <p className="wx-day-weather">{day.weather}</p>

      <dl className="wx-metrics">
        <div>
          <dt>{t('weatherTempRange')}</dt>
          <dd>
            {day.minTempC}–{day.maxTempC}°C
          </dd>
        </div>
        <div>
          <dt>{t('weatherRain')}</dt>
          <dd>{day.rainChance}</dd>
        </div>
        <div className="wx-metrics-wide">
          <dt>{t('weatherWind')}</dt>
          <dd>{day.wind}</dd>
        </div>
        <div className="wx-metrics-wide">
          <dt>{t('weatherTide')}</dt>
          <dd>
            {day.tides.length === 0 ? (
              '—'
            ) : (
              <ul className="wx-tide-list">
                {day.tides.map((tide) => (
                  <li key={`${tide.time}-${tide.heightM}`}>
                    <span
                      className={
                        tide.kind === 'high' ? 'wx-tide-high' : 'wx-tide-low'
                      }
                    >
                      {tide.kind === 'high'
                        ? t('weatherTideHigh')
                        : t('weatherTideLow')}
                    </span>
                    {formatTideTimeDisplay(tide.time)} · {tide.heightM.toFixed(2)}{' '}
                    m
                  </li>
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
    </article>
  )
}

export function WeatherPanel({ onClose }: WeatherPanelProps) {
  const { t, locale } = useLocale()
  const [diveAreaId, setDiveAreaId] = useState(readDiveAreaId)
  const [station, setStation] = useState(readTideStation)
  const [bundle, setBundle] = useState<WeatherBundle | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await fetchWeatherBundle({
        lang: locale === 'zh-Hant' ? 'tc' : 'en',
        tideStation: station,
        diveAreaId,
        days: 7,
      })
      setBundle(data)
    } catch (err) {
      setBundle(null)
      setError(err instanceof Error ? err.message : t('weatherError'))
    } finally {
      setLoading(false)
    }
  }, [locale, station, diveAreaId, t])

  useEffect(() => {
    void load()
  }, [load])

  function handleDiveAreaChange(id: string) {
    setDiveAreaId(id)
    const area = getDiveArea(id)
    setStation(area.defaultTideStation)
    try {
      localStorage.setItem(DIVE_AREA_KEY, id)
      localStorage.setItem(TIDE_STATION_KEY, area.defaultTideStation)
    } catch {
      /* ignore */
    }
  }

  function handleStationChange(code: string) {
    setStation(code)
    try {
      localStorage.setItem(TIDE_STATION_KEY, code)
    } catch {
      /* ignore */
    }
  }

  const today = bundle?.today
  const upcoming = bundle?.upcomingDays ?? []
  const area = getDiveArea(diveAreaId)
  const areaLabel = locale === 'zh-Hant' ? area.labelZh : area.labelEn

  return (
    <BottomSheet className="weather-sheet" initialSnap="mid">
      <div role="dialog" aria-modal="true" className="sheet-dialog-body">
      <header className="activity-sheet-header">
        <div>
          <h2>{t('weatherTitle')}</h2>
          <p className="activity-coords">{t('weatherSource')}</p>
        </div>
        <button
          type="button"
          className="activity-close"
          onClick={onClose}
          aria-label={t('close')}
        >
          ×
        </button>
      </header>

      <div className="weather-body">
        <label className="wx-station">
          {t('weatherDiveArea')}
          <select
            value={diveAreaId}
            onChange={(e) => handleDiveAreaChange(e.target.value)}
          >
            {DIVE_AREAS.map((a) => (
              <option key={a.id} value={a.id}>
                {locale === 'zh-Hant' ? a.labelZh : a.labelEn}
              </option>
            ))}
          </select>
        </label>

        <label className="wx-station">
          {t('weatherTideStation')}
          <select
            value={station}
            onChange={(e) => handleStationChange(e.target.value)}
          >
            {TIDE_STATIONS.map((s) => (
              <option key={s.code} value={s.code}>
                {locale === 'zh-Hant' ? s.labelZh : s.labelEn}
              </option>
            ))}
          </select>
        </label>

        {loading && <p className="wx-status">{t('loading')}</p>}

        {!loading && error && (
          <div className="wx-status wx-status-error">
            <p>{error || t('weatherError')}</p>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => void load()}
            >
              {t('weatherRetry')}
            </button>
          </div>
        )}

        {!loading && bundle && today && (
          <>
            <section className="wx-briefing wx-area-now">
              <h3>
                {t('weatherAreaNow')} · {areaLabel}
              </h3>
              <p className="wx-scope-note">{t('weatherAreaNowNote')}</p>
              <div className="wx-briefing-temps">
                {bundle.areaNow.airTempC != null && (
                  <span>
                    {t('weatherAirTemp')} {bundle.areaNow.airTempC}°C
                    {bundle.areaNow.airTempPlace
                      ? ` · ${bundle.areaNow.airTempPlace}`
                      : ''}
                  </span>
                )}
                <span>
                  {t('weatherRainLastHour')}{' '}
                  {formatRainMm(
                    bundle.areaNow.stationRainMm ??
                      bundle.areaNow.districtRainMm,
                  )}
                  {bundle.areaNow.stationRainPlace ||
                  bundle.areaNow.districtRainPlace
                    ? ` · ${
                        bundle.areaNow.stationRainPlace ??
                        bundle.areaNow.districtRainPlace
                      }`
                    : ''}
                </span>
                {bundle.seaTempC != null && (
                  <span>
                    {t('weatherSeaTempHk')} {bundle.seaTempC}°C
                    {bundle.seaTempPlace
                      ? ` (${t('weatherSeaTempRef')}: ${bundle.seaTempPlace})`
                      : ''}
                  </span>
                )}
              </div>
            </section>

            <section className="wx-briefing">
              <h3>{t('weatherBriefingHk')}</h3>
              <p className="wx-scope-note">{t('weatherHkWideNote')}</p>
              <p>{bundle.todaySummary}</p>
              {bundle.outlook && (
                <p className="wx-outlook">
                  <strong>{t('weatherOutlook')}: </strong>
                  {bundle.outlook}
                </p>
              )}
              {bundle.warningTips.length > 0 && (
                <div className="wx-tips">
                  <strong>{t('weatherTips')}</strong>
                  <ul>
                    {bundle.warningTips.map((tip) => (
                      <li key={tip}>{tip}</li>
                    ))}
                  </ul>
                </div>
              )}
              <p className="wx-updated">
                {t('weatherUpdated')}{' '}
                {new Date(bundle.updatedAt).toLocaleString(
                  locale === 'zh-Hant' ? 'zh-HK' : 'en-HK',
                )}
              </p>
            </section>

            <DayCard day={today} isToday />

            <section className="wx-next">
              <h3>{t('weatherNextDays')}</h3>
              <p className="wx-scope-note">{t('weatherHkWideNote')}</p>
              {upcoming.length === 0 ? (
                <p className="wx-status">{t('weatherNoUpcoming')}</p>
              ) : (
                <div className="wx-day-list">
                  {upcoming.map((day) => (
                    <DayCard key={day.date} day={day} isToday={false} />
                  ))}
                </div>
              )}
            </section>

            {bundle.generalSituation && (
              <p className="wx-general">{bundle.generalSituation}</p>
            )}
          </>
        )}
      </div>
      </div>
    </BottomSheet>
  )
}
