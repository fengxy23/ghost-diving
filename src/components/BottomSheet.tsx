import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'

export type SheetSnap = 'peek' | 'mid' | 'full'

const SNAP_RATIO: Record<SheetSnap, number> = {
  peek: 0.34,
  mid: 0.52,
  full: 0.86,
}

function readAvailableHeight(): number {
  const host = document.querySelector('.app-map')
  let toolbar = 72
  if (host instanceof HTMLElement) {
    const raw = getComputedStyle(host).getPropertyValue('--map-toolbar-height')
    const parsed = Number.parseFloat(raw)
    if (Number.isFinite(parsed) && parsed > 0) toolbar = parsed
  }
  return Math.max(260, window.innerHeight - toolbar - 8)
}

function nearestSnap(ratio: number): SheetSnap {
  let best: SheetSnap = 'mid'
  let bestDist = Infinity
  for (const key of Object.keys(SNAP_RATIO) as SheetSnap[]) {
    const dist = Math.abs(SNAP_RATIO[key] - ratio)
    if (dist < bestDist) {
      best = key
      bestDist = dist
    }
  }
  return best
}

type BottomSheetProps = {
  className: string
  /** Starting snap on mobile. */
  initialSnap?: SheetSnap
  children: ReactNode
}

/**
 * Mobile bottom sheet with a draggable top handle (peek / mid / full).
 * On wider screens it keeps the floating side-panel layout.
 */
export function BottomSheet({
  className,
  initialSnap = 'mid',
  children,
}: BottomSheetProps) {
  const [snap, setSnap] = useState<SheetSnap>(initialSnap)
  const [avail, setAvail] = useState(readAvailableHeight)
  const [desktop, setDesktop] = useState(() =>
    window.matchMedia('(min-width: 720px)').matches,
  )
  const [dragPx, setDragPx] = useState<number | null>(null)
  const draggingRef = useRef(false)
  const startYRef = useRef(0)
  const startHRef = useRef(0)

  useEffect(() => {
    const syncSize = () => setAvail(readAvailableHeight())
    const mq = window.matchMedia('(min-width: 720px)')
    const syncDesktop = () => setDesktop(mq.matches)
    syncSize()
    syncDesktop()
    window.addEventListener('resize', syncSize)
    mq.addEventListener('change', syncDesktop)
    return () => {
      window.removeEventListener('resize', syncSize)
      mq.removeEventListener('change', syncDesktop)
    }
  }, [])

  const settledHeight = Math.round(avail * SNAP_RATIO[snap])
  const height = dragPx ?? settledHeight

  const endDrag = useCallback(() => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setDragPx((current) => {
      if (current == null) return null
      const next = nearestSnap(current / readAvailableHeight())
      setSnap(next)
      return null
    })
  }, [])

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (desktop) return
    if (e.pointerType === 'mouse' && e.button !== 0) return
    draggingRef.current = true
    startYRef.current = e.clientY
    startHRef.current = height
    setDragPx(height)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (!draggingRef.current) return
    const dy = startYRef.current - e.clientY
    const max = avail * 0.92
    const min = avail * 0.28
    const next = Math.min(max, Math.max(min, startHRef.current + dy))
    setDragPx(next)
  }

  return (
    <div
      className={`${className} is-resizable${dragPx != null ? ' is-dragging' : ''}`}
      style={desktop ? undefined : { height, maxHeight: 'none' }}
      data-sheet-snap={snap}
    >
      <div
        className="sheet-drag-region"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        role="separator"
        aria-orientation="horizontal"
        aria-label="Resize panel"
      >
        <div className="activity-sheet-handle" aria-hidden />
      </div>
      {children}
    </div>
  )
}
