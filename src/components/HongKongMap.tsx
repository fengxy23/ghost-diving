import { useState } from 'react'
import {
  MapContainer,
  Marker,
  TileLayer,
  ZoomControl,
} from 'react-leaflet'
import type { LatLngExpression, LatLngBoundsExpression } from 'leaflet'
import type { DiveActivity } from '../types/activity'
import { useLocale } from '../i18n/LocaleContext'
import { MapClickHandler } from './MapClickHandler'
import { setupLeafletDefaultIcon } from '../leafletIcon'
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

type HongKongMapProps = {
  activities: DiveActivity[]
  onMapClick: (lat: number, lng: number) => void
  onMarkerClick: (activity: DiveActivity) => void
}

export function HongKongMap({
  activities,
  onMapClick,
  onMarkerClick,
}: HongKongMapProps) {
  const { t } = useLocale()
  const [showDepth, setShowDepth] = useState(false)

  return (
    <div className="map-shell">
      <div className="map-fab-stack map-fab-stack-right">
        <button
          type="button"
          className={`map-fab${showDepth ? ' is-on' : ''}`}
          aria-pressed={showDepth}
          onClick={() => setShowDepth((v) => !v)}
        >
          {showDepth ? t('hideDepth') : t('showDepth')}
        </button>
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

        {activities.map((activity) => (
          <Marker
            key={activity.id}
            position={[activity.lat, activity.lng]}
            eventHandlers={{
              click: () => onMarkerClick(activity),
            }}
          />
        ))}

        <ZoomControl position="bottomright" />
      </MapContainer>
    </div>
  )
}
