import { useCallback, useEffect, useRef, useState } from 'react'
import {
  MapContainer,
  Marker,
  TileLayer,
  ZoomControl,
} from 'react-leaflet'
import type { LatLngExpression, LatLngBoundsExpression } from 'leaflet'
import type { DiveActivity } from '../types/activity'
import type { GhostNetReport } from '../types/ghostNet'
import { MapCenterTracker } from './MapCenterTracker'
import { MapClickHandler } from './MapClickHandler'
import { WeatherPanel } from './WeatherPanel'
import {
  ghostNetMarkerIcon,
  setupLeafletDefaultIcon,
} from '../leafletIcon'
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
  /** When editing an existing pin, hide its static marker. */
  id: string | null
}

type HongKongMapProps = {
  activities: DiveActivity[]
  ghostNets: GhostNetReport[]
  onMapClick: (lat: number, lng: number) => void
  onMarkerClick: (activity: DiveActivity) => void
  onGhostNetClick: (report: GhostNetReport) => void
  onReportNet: (lat: number, lng: number) => void
  query: string
  onQueryChange: (query: string) => void
  canEdit: boolean
  activityOpen?: boolean
  netReportOpen?: boolean
  activityDraftLocation?: DraftLocation | null
  netDraftLocation?: DraftLocation | null
  onActivityDraftLocationChange?: (lat: number, lng: number) => void
  onNetDraftLocationChange?: (lat: number, lng: number) => void
  onDismissSheets?: () => void
  onExportLogs?: () => void
  onSignOut?: () => void
}

export function HongKongMap({
  activities,
  ghostNets,
  onMapClick,
  onMarkerClick,
  onGhostNetClick,
  onReportNet,
  query,
  onQueryChange,
  canEdit,
  activityOpen = false,
  netReportOpen = false,
  activityDraftLocation = null,
  netDraftLocation = null,
  onActivityDraftLocationChange,
  onNetDraftLocationChange,
  onDismissSheets,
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
  const mapCenterRef = useRef({ lat: 22.3193, lng: 114.1694 })

  const handleCenterChange = useCallback((lat: number, lng: number) => {
    mapCenterRef.current = { lat, lng }
  }, [])

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  useEffect(() => {
    const toolbar = toolbarRef.current
    const shell = shellRef.current
    if (!toolbar || !shell) return

    const syncToolbarHeight = () => {
      const height = Math.ceil(toolbar.getBoundingClientRect().height)
      const value = `${height}px`
      shell.style.setProperty('--map-toolbar-height', value)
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

  useEffect(() => {
    if (activityOpen || netReportOpen) setWeatherOpen(false)
  }, [activityOpen, netReportOpen])

  function openWeather() {
    onDismissSheets?.()
    setSearchOpen(false)
    setWeatherOpen(true)
  }

  function handleReportClick() {
    setWeatherOpen(false)
    setSearchOpen(false)
    const { lat, lng } = mapCenterRef.current
    onReportNet(lat, lng)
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
              className={`map-fab map-fab-report${netReportOpen ? ' is-on' : ''}`}
              aria-pressed={netReportOpen}
              aria-label={t('reportNetAria')}
              onClick={handleReportClick}
            >
              {t('reportNet')}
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
            {onSignOut && (
              <button
                type="button"
                className="map-fab map-fab-account"
                onClick={onSignOut}
                title={canEdit ? t('roleAdminHint') : t('roleVisitorHint')}
                aria-label={
                  canEdit ? t('signOutAdmin') : t('signOutVisitor')
                }
              >
                {canEdit ? t('signOutAdmin') : t('signOutVisitor')}
              </button>
            )}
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

        <MapCenterTracker onCenterChange={handleCenterChange} />
        <MapClickHandler onMapClick={onMapClick} />

        {activities
          .filter((activity) => {
            if (
              canEdit &&
              activityDraftLocation?.id &&
              activity.id === activityDraftLocation.id
            ) {
              return false
            }
            return true
          })
          .map((activity) => (
            <Marker
              key={`act-${activity.id}`}
              position={[activity.lat, activity.lng]}
              eventHandlers={{
                click: () => onMarkerClick(activity),
              }}
            />
          ))}

        {ghostNets
          .filter((report) => {
            if (netDraftLocation?.id && report.id === netDraftLocation.id) {
              return false
            }
            return true
          })
          .map((report) => (
            <Marker
              key={`net-${report.id}`}
              position={[report.lat, report.lng]}
              icon={ghostNetMarkerIcon}
              eventHandlers={{
                click: () => onGhostNetClick(report),
              }}
            />
          ))}

        {activityDraftLocation &&
          canEdit &&
          onActivityDraftLocationChange && (
            <Marker
              position={[
                activityDraftLocation.lat,
                activityDraftLocation.lng,
              ]}
              draggable
              eventHandlers={{
                dragend: (event) => {
                  const { lat, lng } = event.target.getLatLng()
                  onActivityDraftLocationChange(lat, lng)
                },
              }}
            />
          )}

        {netDraftLocation && onNetDraftLocationChange && (
          <Marker
            position={[netDraftLocation.lat, netDraftLocation.lng]}
            icon={ghostNetMarkerIcon}
            draggable
            eventHandlers={{
              dragend: (event) => {
                const { lat, lng } = event.target.getLatLng()
                onNetDraftLocationChange(lat, lng)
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
