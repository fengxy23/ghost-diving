import { useEffect, useRef } from 'react'
import { useMap } from 'react-leaflet'

type MapFlyToProps = {
  lat: number
  lng: number
  zoom?: number
  /** Only flies when this id changes — not on every live GPS update. */
  requestId: number
}

/** Fly the map to a fix after Locate me (must live inside MapContainer). */
export function MapFlyTo({ lat, lng, zoom = 15, requestId }: MapFlyToProps) {
  const map = useMap()
  const lastRequestRef = useRef<number | null>(null)

  useEffect(() => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return
    if (lastRequestRef.current === requestId) return
    lastRequestRef.current = requestId
    map.flyTo([lat, lng], Math.max(map.getZoom(), zoom), {
      animate: true,
      duration: 0.85,
    })
  }, [map, lat, lng, zoom, requestId])

  return null
}
