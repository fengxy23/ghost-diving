import { useMapEvents } from 'react-leaflet'

type MapClickHandlerProps = {
  onMapClick: (lat: number, lng: number) => void
}

/** Captures map taps for creating a new activity pin. */
export function MapClickHandler({ onMapClick }: MapClickHandlerProps) {
  useMapEvents({
    click(e) {
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
  })
  return null
}
