import { useEffect } from 'react'
import { useMap } from 'react-leaflet'

type MapFlyToProps = {
  lat: number
  lng: number
  zoom?: number
  /** Bump to re-trigger fly when the same coords are requested again. */
  requestId: number
}

/** Fly the map to a fix after Locate me (must live inside MapContainer). */
export function MapFlyTo({ lat, lng, zoom = 15, requestId }: MapFlyToProps) {
  const map = useMap()

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
    map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), {
      animate: true,
      duration: 0.85,
    })
  }, [map, lat, lng, zoom, requestId])

  return null
}
