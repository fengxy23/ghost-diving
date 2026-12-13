import { useEffect, useRef, useState } from 'react'
import {
  MapContainer,
  Marker,
  TileLayer,
  ZoomControl,
} from 'react-leaflet'
import type { LatLngExpression, LatLngBoundsExpression } from 'leaflet'
import type { DiveActivity } from '../types/activity'
import { MapClickHandler } from './MapClickHandler'
import { WeatherPanel } from './WeatherPanel'
import { setupLeafletDefaultIcon } from '../leafletIcon'
import { useLocale } from '../i18n/LocaleContext'
import 'leaflet/dist/leaflet.css'

setupLeafletDefaultIcon()

/** Rough center of Hong Kong (Victoria Harbour area) */
const HK_CENTER: LatLngExpression = [22.3193, 114.1694]
const HK_BOUNDS: LatLngBoundsExpression = [
  [22.11671, 113.71722],
  [22.5839, 114.5238],
]
const DEFAULT_ZOOM = 11
const MIN_ZOOM = 9
const MAX_ZOOM = 18

/**
 * Hong Kong Marine Department eSeaGo chart tiles (via MSDI).
 * Version folder may change when charts are republished; check
 * https://msdi.hydro.gov.hk/api/eseago/xyztiles?token=eseago&os=MSDI&app_version=1.0.0
 */
const ESEAGO_TILE_URL =
  'https://d1j5dd6m0swrwe.cloudfront.net/XYZTiles/1795744043/{z}/{x}/{y}.png'
const ESEAGO_MAX_NATIVE_ZOOM = 16

type DraftLocation = {
  lat: number
  lng: number
  /** When editing an existing log, hide its static marker. */
  activityId: string | null
}

type HongKongMapProps = {
  activities: DiveActivity[]
  onMapClick: (lat: number, lng: number) => void
  onMarkerClick: (activity: DiveActivity) => void
  query: string
  onQueryChange: (query: string) => void
  canEdit: boolean
  /** True while a dive-log sheet is open in the parent. */
  activityOpen?: boolean
  draftLocation?: DraftLocation | null
  onDraftLocationChange?: (lat: number, lng: number) => void
  /** Close dive-log sheet before opening weather (or other overlays). */
  onDismissActivity?: () => void
  /** Admin-only: download all logs as Excel-friendly CSV. */
  onExportLogs?: () => void
  onSignOut?: () => void
}

export function HongKongMap({
  activities,
  onMapClick,
  onMarkerClick,
  query,
  onQueryChange,
  canEdit,
  activityOpen = false,
  draftLocation = null,
  onDraftLocationChange,
  onDismissActivity,
  onExportLogs,
  onSignOut,
}: HongKongMapProps) {
  const { t, toggleLocale } = useLocale()
  const [showDepth, setShowDepth] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [weatherOpen, setWeatherOpen] = useState(false)
  const searchInputRef = useRef<HTMLInputElement>(null)
  const toolbarRef = useRef<HTMLDivElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  // Keep overlays below the (possibly wrapped) floating toolbar.
  useEffect(() => {
    const toolbar = toolbarRef.current
    const shell = shellRef.current
    if (!toolbar || !shell) return

    const syncToolbarHeight = () => {
      const height = Math.ceil(toolbar.getBoundingClientRect().height)
      const value = `${height}px`
      shell.style.setProperty('--map-toolbar-height', value)
      // Activity sheet lives in .app-map (sibling of this shell).
      const host = shell.closest('.app-map')
      if (host instanceof HTMLElement) {
        host.style.setProperty('--map-toolbar-height', value)
      }
    }

    syncToolbarHeight()
    const observer = new ResizeObserver(syncToolbarHeight)
    observer.observe(toolbar)
    return () => observer.disconnect()
  }, [searchOpen])

  // Opening a dive log takes the sheet; dismiss weather underneath.
  useEffect(() => {
    if (activityOpen) setWeatherOpen(false)
  }, [activityOpen])

  function openWeather() {
    onDismissActivity?.()
    setSearchOpen(false)
    setWeatherOpen(true)
  }

  return (
    <div className="map-shell" ref={shellRef}>
      <div className="map-toolbar" ref={toolbarRef}>
        <div className="map-toolbar-row">
          <div className="map-toolbar-left">
            <button
              type="button"
              className={`map-fab map-fab-depth${showDepth ? ' is-on' : ''}`}
              aria-pressed={showDepth}
              onClick={() => setShowDepth((v) => !v)}
            >
              {showDepth ? t('hideDepth') : t('showDepth')}
            </button>

            <button
              type="button"
              className={`map-fab map-fab-search${searchOpen || query.trim() ? ' is-on' : ''}`}
              aria-pressed={searchOpen}
              aria-label={searchOpen ? t('closeSearch') : t('search')}
              onClick={() => {
                setWeatherOpen(false)
                setSearchOpen((open) => !open)
              }}
            >
              {t('search')}
            </button>

            <button
              type="button"
              className={`map-fab map-fab-weather${weatherOpen ? ' is-on' : ''}`}
              aria-pressed={weatherOpen}
              onClick={() => {
                if (weatherOpen) {
                  setWeatherOpen(false)
                } else {
                  openWeather()
                }
              }}
            >
              {t('weatherBtn')}
            </button>

            <button
              type="button"
              className="map-fab map-fab-lang"
              aria-label={t('langSwitchAria')}
              onClick={toggleLocale}
            >
              {t('langSwitch')}
            </button>
          </div>

          <div className="map-toolbar-right">
            {canEdit && onExportLogs && (
              <button
                type="button"
                className="map-fab map-fab-export"
                onClick={onExportLogs}
                title={t('exportLogsHint')}
              >
                {t('exportLogs')}
              </button>
            )}
            {onSignOut && (
              <button
                type="button"
                className="map-fab map-fab-account"
                onClick={onSignOut}
                title={canEdit ? t('roleAdminHint') : t('roleVisitorHint')}
              >
                <span className="map-role-chip">
                  {canEdit ? t('admin') : t('viewer')}
                </span>
                <span className="map-signout-label">{t('signOut')}</span>
              </button>
            )}
          </div>
        </div>

        {searchOpen && (
          <div className="map-search-panel">
            <input
              ref={searchInputRef}
              type="search"
              className="map-search-input"
              placeholder={t('searchPlaceholder')}
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              aria-label={t('search')}
            />
          </div>
        )}
      </div>

      <MapContainer
        center={HK_CENTER}
        zoom={DEFAULT_ZOOM}
        minZoom={MIN_ZOOM}
        maxZoom={MAX_ZOOM}
        maxBounds={HK_BOUNDS}
        maxBoundsViscosity={0.8}
        zoomControl={false}
        className="hk-map"
        scrollWheelZoom
        doubleClickZoom
        touchZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {showDepth && (
          <TileLayer
            url={ESEAGO_TILE_URL}
            maxNativeZoom={ESEAGO_MAX_NATIVE_ZOOM}
            maxZoom={MAX_ZOOM}
            opacity={0.92}
            attribution='Chart depth &copy; <a href="https://msdi.hydro.gov.hk/">Hong Kong Marine Department</a> (eSeaGo / MSDI)'
          />
        )}

        <MapClickHandler onMapClick={onMapClick} />

        {activities
          .filter((activity) => {
            // While admin is relocating this log, hide its static pin
            // (a draggable draft pin is shown instead).
            if (
              canEdit &&
              draftLocation?.activityId &&
              activity.id === draftLocation.activityId
            ) {
              return false
            }
            return true
          })
          .map((activity) => (
            <Marker
              key={activity.id}
              position={[activity.lat, activity.lng]}
              eventHandlers={{
                click: () => onMarkerClick(activity),
              }}
            />
          ))}

        {draftLocation && canEdit && onDraftLocationChange && (
          <Marker
            position={[draftLocation.lat, draftLocation.lng]}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = event.target.getLatLng()
                onDraftLocationChange(lat, lng)
              },
            }}
          />
        )}

        <ZoomControl position="bottomright" />
      </MapContainer>

      {weatherOpen && (
        <>
          <button
            type="button"
            className="activity-backdrop"
            aria-label={t('close')}
            onClick={() => setWeatherOpen(false)}
          />
          <WeatherPanel onClose={() => setWeatherOpen(false)} />
        </>
      )}
    </div>
  )
}
