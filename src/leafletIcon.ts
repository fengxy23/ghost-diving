import L from 'leaflet'
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

/** Fix default Leaflet marker icons under Vite bundling (blue dive-log pins). */
export function setupLeafletDefaultIcon(): void {
  const proto = L.Icon.Default.prototype as L.Icon.Default & {
    _getIconUrl?: unknown
  }
  delete proto._getIconUrl
  L.Icon.Default.mergeOptions({
    iconRetinaUrl: markerIcon2x,
    iconUrl: markerIcon,
    shadowUrl: markerShadow,
  })
}

/** Red pin for ghost-net spot reports (contrasts with default blue dive logs). */
export const ghostNetMarkerIcon = L.divIcon({
  className: 'ghost-net-marker',
  html: '<span class="ghost-net-marker-pin" aria-hidden="true"></span>',
  iconSize: [28, 40],
  iconAnchor: [14, 40],
  popupAnchor: [0, -36],
})

/**
 * Live GPS “you are here” — flat pulsing ring (not a pin/arrow).
 * Distinct from blue dive-log pins and red ghost-net pins.
 */
export const userLocationMarkerIcon = L.divIcon({
  className: 'user-location-marker',
  html:
    '<span class="user-location-pulse" aria-hidden="true"></span>' +
    '<span class="user-location-dot" aria-hidden="true"></span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
})
