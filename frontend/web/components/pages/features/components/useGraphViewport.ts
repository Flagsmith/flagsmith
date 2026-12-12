import { RefObject, useCallback, useEffect, useRef, useState } from 'react'

export type Viewport = { x: number; y: number; k: number }
export type Point = { x: number; y: number }

const MIN_ZOOM = 0.3
const MAX_ZOOM = 2
const STEP = 1.2
const FIT_PADDING = 24
const FIT_MAX = 1

const clamp = (k: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, k))

// Pan and zoom for an SVG whose content is drawn inside one transformed group.
// Coordinates inside that group ("world" points) are independent of zoom.
export const useGraphViewport = (
  svgRef: RefObject<SVGSVGElement | null>,
  contentWidth: number,
  contentHeight: number,
) => {
  const [viewport, setViewport] = useState<Viewport>({ k: 1, x: 0, y: 0 })
  const current = useRef(viewport)
  current.current = viewport

  const toLocal = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = svgRef.current?.getBoundingClientRect()
      return { x: clientX - (rect?.left ?? 0), y: clientY - (rect?.top ?? 0) }
    },
    [svgRef],
  )

  const toWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const local = toLocal(clientX, clientY)
      const { k, x, y } = current.current
      return { x: (local.x - x) / k, y: (local.y - y) / k }
    },
    [toLocal],
  )

  // Zooms keeping the local point under the cursor still.
  const zoomAt = useCallback((factor: number, at?: Point) => {
    setViewport(({ k, x, y }) => {
      const next = clamp(k * factor)
      const rect = svgRef.current?.getBoundingClientRect()
      const anchor = at ?? {
        x: (rect?.width ?? 0) / 2,
        y: (rect?.height ?? 0) / 2,
      }
      return {
        k: next,
        x: anchor.x - (anchor.x - x) * (next / k),
        y: anchor.y - (anchor.y - y) * (next / k),
      }
    })
  }, [svgRef])

  const centerOn = useCallback(
    (worldX: number, worldY: number, zoom?: number) => {
      const rect = svgRef.current?.getBoundingClientRect()
      if (!rect?.width) return
      const k = clamp(zoom ?? current.current.k)
      setViewport({
        k,
        x: rect.width / 2 - worldX * k,
        y: rect.height / 2 - worldY * k,
      })
    },
    [svgRef],
  )

  const fit = useCallback(() => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect?.width || !contentWidth || !contentHeight) return
    const k = clamp(
      Math.min(
        (rect.width - FIT_PADDING * 2) / contentWidth,
        (rect.height - FIT_PADDING * 2) / contentHeight,
        FIT_MAX,
      ),
    )
    setViewport({
      k,
      x: (rect.width - contentWidth * k) / 2,
      y: (rect.height - contentHeight * k) / 2,
    })
  }, [svgRef, contentWidth, contentHeight])

  // Native listener: React's wheel handler is passive and can't stop the
  // modal scrolling while zooming.
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomAt(
        event.deltaY < 0 ? STEP : 1 / STEP,
        toLocal(event.clientX, event.clientY),
      )
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [svgRef, zoomAt, toLocal])

  return {
    centerOn,
    fit,
    getViewport: () => current.current,
    panBy: (dx: number, dy: number) =>
      setViewport((v) => ({ ...v, x: v.x + dx, y: v.y + dy })),
    setViewport,
    toWorld,
    viewport,
    zoomIn: () => zoomAt(STEP),
    zoomOut: () => zoomAt(1 / STEP),
    zoomPercent: Math.round(viewport.k * 100),
  }
}
