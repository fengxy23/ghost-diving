import { useEffect, useRef } from 'react'
import L from 'leaflet'
import { useMap, useMapEvents } from 'react-leaflet'

type MapClickHandlerProps = {
  onMapClick: (lat: number, lng: number) => void
}

const LONG_PRESS_MS = 550
const MOVE_CANCEL_PX = 12

/**
 * Opens the add-log flow on single click/tap, and also on long-press
 * (mobile) / right-click (desktop context menu).
 */
export function MapClickHandler({ onMapClick }: MapClickHandlerProps) {
  const map = useMap()
  const suppressClickRef = useRef(false)
  const timerRef = useRef<number | null>(null)
  const startRef = useRef<{ x: number; y: number } | null>(null)

  function clearTimer() {
    if (timerRef.current != null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    startRef.current = null
  }

  useMapEvents({
    click(e) {
      if (suppressClickRef.current) {
        suppressClickRef.current = false
        return
      }
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
    contextmenu(e) {
      // Desktop right-click / some mobile long-presses
      const original = e.originalEvent
      original.preventDefault()
      suppressClickRef.current = true
      onMapClick(e.latlng.lat, e.latlng.lng)
    },
  })

  useEffect(() => {
    const container = map.getContainer()

    const onTouchStart = (ev: TouchEvent) => {
      if (ev.touches.length !== 1) {
        clearTimer()
        return
      }
      const touch = ev.touches[0]
      startRef.current = { x: touch.clientX, y: touch.clientY }
      clearTimer()
      timerRef.current = window.setTimeout(() => {
        const start = startRef.current
        if (!start) return
        const rect = container.getBoundingClientRect()
        const point = map.containerPointToLatLng(
          L.point(start.x - rect.left, start.y - rect.top),
        )
        suppressClickRef.current = true
        onMapClick(point.lat, point.lng)
        timerRef.current = null
        startRef.current = null
      }, LONG_PRESS_MS)
    }

    const onTouchMove = (ev: TouchEvent) => {
      if (!startRef.current || ev.touches.length !== 1) {
        clearTimer()
        return
      }
      const touch = ev.touches[0]
      const dx = touch.clientX - startRef.current.x
      const dy = touch.clientY - startRef.current.y
      if (dx * dx + dy * dy > MOVE_CANCEL_PX * MOVE_CANCEL_PX) {
        clearTimer()
      }
    }

    const onTouchEnd = () => clearTimer()

    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: true })
    container.addEventListener('touchend', onTouchEnd)
    container.addEventListener('touchcancel', onTouchEnd)

    return () => {
      clearTimer()
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onTouchEnd)
      container.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [map, onMapClick])

  return null
}
