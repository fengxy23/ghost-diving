import { useCallback, useEffect, useState } from 'react'
import { useLocale } from '../i18n/LocaleContext'
import {
  TIDE_STATIONS,
  diveCueFromDay,
  fetchWeatherBundle,
  formatTideTimeDisplay,
  weatherIconUrl,
  type DayForecast,
  type WeatherBundle,
} from '../weather/hko'

const TIDE_STATION_KEY = 'ghost-diving-tide-station'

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
  return 'CCH'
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
                    {formatTideTimeDisplay(tide.time)} · {tide.heightM.toFixed(2)} m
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
        days: 7,
      })
      setBundle(data)
    } catch (err) {
      setBundle(null)
      setError(err instanceof Error ? err.message : t('weatherError'))
    } finally {
      setLoading(false)
    }
  }, [locale, station, t])

  useEffect(() => {
    void load()
  }, [load])

  function handleStationChange(code: string) {
    setStation(code)
    try {
      localStorage.setItem(TIDE_STATION_KEY, code)
    } catch {
      /* ignore */
    }
  }

  const today = bundle?.days[0]
  const rest = bundle?.days.slice(1) ?? []

  return (
    <div className="weather-sheet" role="dialog" aria-modal="true">
      <div className="activity-sheet-handle" aria-hidden />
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
            <button type="button" className="btn-secondary" onClick={() => void load()}>
              {t('weatherRetry')}
            </button>
          </div>
        )}

        {!loading && bundle && today && (
          <>
            <section className="wx-briefing">
              <h3>{t('weatherBriefing')}</h3>
              <div className="wx-briefing-temps">
                {bundle.airTempC != null && (
                  <span>
                    {t('weatherAirTemp')} {bundle.airTempC}°C
                    {bundle.airTempPlace ? ` · ${bundle.airTempPlace}` : ''}
                  </span>
                )}
                {bundle.seaTempC != null && (
                  <span>
                    {t('weatherSeaTemp')} {bundle.seaTempC}°C
                    {bundle.seaTempPlace ? ` · ${bundle.seaTempPlace}` : ''}
                  </span>
                )}
              </div>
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
              <div className="wx-day-list">
                {rest.map((day) => (
                  <DayCard key={day.date} day={day} isToday={false} />
                ))}
              </div>
            </section>

            {bundle.generalSituation && (
              <p className="wx-general">{bundle.generalSituation}</p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
