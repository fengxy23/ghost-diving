export type GeoFix = {
  lat: number
  lng: number
  /** Horizontal accuracy in metres, when the device reports it. */
  accuracyM: number | null
}

export type GeoErrorCode =
  | 'unsupported'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unknown'

export class GeoLocationError extends Error {
  code: GeoErrorCode

  constructor(code: GeoErrorCode, message: string) {
    super(message)
    this.name = 'GeoLocationError'
    this.code = code
  }
}

export function isGeolocationAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'geolocation' in navigator
}

/** Rough WeChat / WeCom in-app browser detection for a soft “open in browser” tip. */
export function isLikelyWeChatBrowser(): boolean {
  if (typeof navigator === 'undefined') return false
  return /MicroMessenger|WXWork/i.test(navigator.userAgent)
}

function toFix(coords: GeolocationCoordinates): GeoFix {
  return {
    lat: coords.latitude,
    lng: coords.longitude,
    accuracyM:
      typeof coords.accuracy === 'number' && Number.isFinite(coords.accuracy)
        ? coords.accuracy
        : null,
  }
}

function mapPositionError(err: GeolocationPositionError): GeoLocationError {
  if (err.code === err.PERMISSION_DENIED) {
    return new GeoLocationError(
      'denied',
      'Location permission denied. You can still place pins by tapping the map.',
    )
  }
  if (err.code === err.POSITION_UNAVAILABLE) {
    return new GeoLocationError(
      'unavailable',
      'Could not read GPS right now. Try again outdoors, or place the pin manually.',
    )
  }
  if (err.code === err.TIMEOUT) {
    return new GeoLocationError(
      'timeout',
      'Location timed out. Try again, or place the pin manually.',
    )
  }
  return new GeoLocationError('unknown', err.message || 'Location failed')
}

const LOCATE_OPTIONS: PositionOptions = {
  enableHighAccuracy: true,
  timeout: 20_000,
  maximumAge: 5_000,
}

export function getUserLocation(): Promise<GeoFix> {
  if (!isGeolocationAvailable()) {
    return Promise.reject(
      new GeoLocationError(
        'unsupported',
        'This browser cannot share location. Open the site in Safari or Chrome, or place the pin manually.',
      ),
    )
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(toFix(pos.coords)),
      (err) => reject(mapPositionError(err)),
      LOCATE_OPTIONS,
    )
  })
}

/** Keep updating while the locate bar is open; call stop() to end. */
export function watchUserLocation(
  onFix: (fix: GeoFix) => void,
  onError?: (err: GeoLocationError) => void,
): { stop: () => void } {
  if (!isGeolocationAvailable()) {
    onError?.(
      new GeoLocationError(
        'unsupported',
        'This browser cannot share location.',
      ),
    )
    return { stop: () => undefined }
  }

  const id = navigator.geolocation.watchPosition(
    (pos) => onFix(toFix(pos.coords)),
    (err) => onError?.(mapPositionError(err)),
    {
      enableHighAccuracy: true,
      timeout: 25_000,
      maximumAge: 3_000,
    },
  )

  return {
    stop: () => {
      navigator.geolocation.clearWatch(id)
    },
  }
}
