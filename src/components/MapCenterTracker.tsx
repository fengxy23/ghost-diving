import { useEffect } from 'react'
import { useMap, useMapEvents } from 'react-leaflet'

type MapCenterTrackerProps = {
  onCenterChange: (lat: number, lng: number) => void
}

/** Keeps parent updated with the current map centre (for Report button). */
export function MapCenterTracker({ onCenterChange }: MapCenterTrackerProps) {
  const map = useMap()

  useEffect(() => {
    const { lat, lng } = map.getCenter()
    onCenterChange(lat, lng)
  }, [map, onCenterChange])

  useMapEvents({
    moveend: () => {
      const { lat, lng } = map.getCenter()
      onCenterChange(lat, lng)
    },
  })

  return null
}
