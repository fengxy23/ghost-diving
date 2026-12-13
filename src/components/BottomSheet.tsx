import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'

/** Keep handle + title row + close button visible when collapsed. */
const MIN_SHEET_PX = 148
const DRAG_THRESHOLD_PX = 5

function readAvailableHeight(): number {
  const host = document.querySelector('.app-map')
  let toolbar = 72
  if (host instanceof HTMLElement) {
    const raw = getComputedStyle(host).getPropertyValue('--map-toolbar-height')
    const parsed = Number.parseFloat(raw)
    if (Number.isFinite(parsed) && parsed > 0) toolbar = parsed
  }
  return Math.max(MIN_SHEET_PX + 40, window.innerHeight - toolbar - 8)
}

function clampHeight(px: number, avail: number): number {
  return Math.min(avail, Math.max(MIN_SHEET_PX, px))
}

type BottomSheetProps = {
  className: string
  /**
   * Starting height as a fraction of the space under the floating toolbar.
   * Defaults to nearly full (1) so content is readable; drag freely afterward.
   */
  initialRatio?: number
  children: ReactNode
}

/**
 * Mobile bottom sheet with a free-range height drag (handle + header).
 * On wider screens it keeps the floating side-panel layout.
 */
export function BottomSheet({
  className,
  initialRatio = 1,
  children,
}: BottomSheetProps) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [avail, setAvail] = useState(readAvailableHeight)
  const [desktop, setDesktop] = useState(() =>
    window.matchMedia('(min-width: 720px)').matches,
  )
  const [heightPx, setHeightPx] = useState(() =>
    clampHeight(readAvailableHeight() * initialRatio, readAvailableHeight()),
  )
  const [dragging, setDragging] = useState(false)

  const draggingRef = useRef(false)
  const startedRef = useRef(false)
  const startYRef = useRef(0)
  const startHRef = useRef(0)
  const heightRef = useRef(heightPx)
  const availRef = useRef(avail)
  const pointerIdRef = useRef<number | null>(null)

  heightRef.current = heightPx
  availRef.current = avail

  useEffect(() => {
    const syncSize = () => {
      const next = readAvailableHeight()
      setAvail(next)
      setHeightPx((h) => {
        // Stay pinned to the top if the user had the sheet nearly full.
        if (h >= availRef.current - 12) return next
        return clampHeight(h, next)
      })
    }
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

  // Reduce browser pull-to-refresh stealing the sheet drag gesture.
  useEffect(() => {
    if (desktop) return
    const html = document.documentElement
    const body = document.body
    const prevHtml = html.style.overscrollBehaviorY
    const prevBody = body.style.overscrollBehaviorY
    html.style.overscrollBehaviorY = 'none'
    body.style.overscrollBehaviorY = 'none'
    return () => {
      html.style.overscrollBehaviorY = prevHtml
      body.style.overscrollBehaviorY = prevBody
    }
  }, [desktop])

  const endDrag = useCallback(() => {
    if (!draggingRef.current) return
    draggingRef.current = false
    startedRef.current = false
    pointerIdRef.current = null
    setDragging(false)
    setHeightPx((h) => clampHeight(h, availRef.current))
  }, [])

  const onPointerMove = useCallback((evt: Event) => {
    if (!draggingRef.current) return
    if (!(evt instanceof PointerEvent)) return
    if (
      pointerIdRef.current != null &&
      evt.pointerId !== pointerIdRef.current
    ) {
      return
    }
    const dy = startYRef.current - evt.clientY
    if (!startedRef.current) {
      if (Math.abs(dy) < DRAG_THRESHOLD_PX) return
      startedRef.current = true
      setDragging(true)
    }
    evt.preventDefault()
    setHeightPx(clampHeight(startHRef.current + dy, availRef.current))
  }, [])

  const onPointerUp = useCallback(
    (evt: Event) => {
      if (!(evt instanceof PointerEvent)) {
        endDrag()
        return
      }
      if (
        pointerIdRef.current != null &&
        evt.pointerId !== pointerIdRef.current
      ) {
        return
      }
      endDrag()
    },
    [endDrag],
  )

  const beginDrag = useCallback(
    (evt: Event) => {
      if (desktop) return
      if (!(evt instanceof PointerEvent)) return
      if (evt.pointerType === 'mouse' && evt.button !== 0) return
      const target = evt.target
      if (
        target instanceof Element &&
        target.closest('button, a, input, select, textarea, label')
      ) {
        return
      }
      draggingRef.current = true
      startedRef.current = false
      pointerIdRef.current = evt.pointerId
      startYRef.current = evt.clientY
      startHRef.current = heightRef.current
      try {
        ;(evt.currentTarget as HTMLElement).setPointerCapture(evt.pointerId)
      } catch {
        /* ignore */
      }
    },
    [desktop],
  )

  // Handle + header share the same free-height drag; content still scrolls.
  useEffect(() => {
    if (desktop) return
    const root = rootRef.current
    if (!root) return

    const regions = [
      root.querySelector('.sheet-drag-region'),
      root.querySelector('.activity-sheet-header'),
    ].filter((el): el is Element => el instanceof Element)

    const moveOpts: AddEventListenerOptions = { passive: false }
    for (const el of regions) {
      el.addEventListener('pointerdown', beginDrag)
      el.addEventListener('pointermove', onPointerMove, moveOpts)
      el.addEventListener('pointerup', onPointerUp)
      el.addEventListener('pointercancel', onPointerUp)
      if (el instanceof HTMLElement) {
        el.classList.add('is-sheet-drag-surface')
      }
    }

    return () => {
      for (const el of regions) {
        el.removeEventListener('pointerdown', beginDrag)
        el.removeEventListener('pointermove', onPointerMove)
        el.removeEventListener('pointerup', onPointerUp)
        el.removeEventListener('pointercancel', onPointerUp)
        if (el instanceof HTMLElement) {
          el.classList.remove('is-sheet-drag-surface')
        }
      }
    }
  }, [desktop, beginDrag, onPointerMove, onPointerUp])

  return (
    <div
      ref={rootRef}
      className={`${className} is-resizable${dragging ? ' is-dragging' : ''}`}
      style={desktop ? undefined : { height: heightPx, maxHeight: 'none' }}
    >
      <div
        className="sheet-drag-region"
        role="separator"
        aria-orientation="horizontal"
        aria-valuemin={MIN_SHEET_PX}
        aria-valuemax={avail}
        aria-valuenow={Math.round(heightPx)}
        aria-label="Resize panel"
      >
        <div className="activity-sheet-handle" aria-hidden />
      </div>
      {children}
    </div>
  )
}
