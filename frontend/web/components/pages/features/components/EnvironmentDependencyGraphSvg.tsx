import {
  DragEvent,
  FC,
  PointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { FeatureEnvironmentDependencyState } from 'common/types/responses'
import {
  HEADER_Y,
  buildDependencyGraphLayout,
  graphNodeDimensions,
  type GraphNode,
  type LayoutEdge,
} from './environmentDependencyLayout'
import { featureStateMap, statusLabel } from './dependencyExplorerUtils'
import {
  edgeKey,
  type ConnectCheck,
  type EdgeChangeStatus,
  type EdgeKey,
} from './dependencyDraft'
import {
  ADDED_EDGE,
  EDGE,
  EDGE_UNSATISFIED,
  FEATURE_DRAG_TYPE,
  MUTED_EDGE,
  REMOVED_EDGE,
  SELECTED,
  edgeDash,
  edgeMarker,
  edgeStroke,
  statusColour,
} from './graphTheme'
import GraphNodeView, { TargetState } from './GraphNodeView'
import GraphCanvasControls from './GraphCanvasControls'
import { Point, Viewport, useGraphViewport } from './useGraphViewport'

export type DependencyGraphViewportApi = {
  captureViewport: () => Viewport
  restoreViewport: (viewport: Viewport) => void
  fit: () => void
}

export type GraphConnect = {
  canConnect: (featureId: number, prerequisiteId: number) => ConnectCheck
  onConnect: (featureId: number, prerequisiteId: number) => void
  canReconnect: (key: EdgeKey, prerequisiteId: number) => ConnectCheck
  onReconnect: (key: EdgeKey, prerequisiteId: number) => void
  onRefused: (message: string) => void
  onConnectEmpty?: (
    fromId: number,
    client: { x: number; y: number },
    reconnectKey?: EdgeKey,
  ) => void
}

type EnvironmentDependencyGraphSvgProps = {
  edges: LayoutEdge[]
  features?: FeatureEnvironmentDependencyState[]
  selectedFeatureId: number | null
  onSelectFeature: (featureId: number) => void
  selectedEdgeKey?: EdgeKey | null
  onSelectEdge?: (key: EdgeKey) => void
  // While editing, how each drawn edge differs from the live graph.
  edgeStatus?: (key: EdgeKey) => EdgeChangeStatus
  // Features added to the canvas without relationships.
  extraFeatureIds?: number[]
  // Moved nodes, by node key. Visual only: never changes a relationship.
  positions: Record<string, Point>
  onMoveNode: (key: string, at: Point) => void
  onResetLayout: () => void
  // Present while editing: drag from a node's handle to draft a relationship.
  connect?: GraphConnect
  // A feature dragged from the palette was dropped at this canvas point.
  onDropFeature?: (featureId: number, at: Point) => void
  onCanvasContextMenu?: (client: { x: number; y: number }) => void
  evaluationNote?: string
  focusFeatureRequest?: { featureId: number; nonce: number } | null
  /** Hides unrelated nodes instead of fading them when a feature is selected. */
  relationshipFocusMode?: boolean
  /** Recenters and scales the visible layout (for example after entering focus). */
  fitContentRequest?: number
  onRegisterViewport?: (api: DependencyGraphViewportApi | null) => void
  /** Clears the selected node/edge when the user clicks empty canvas (not drag-pan). */
  onClearSelection?: () => void
  simulationMode?: boolean
  simulationModifiedIds?: Set<number>
  simulationNodeCaptions?: Map<number, string>
}

type Gesture =
  | { kind: 'pan'; last: Point; start: Point }
  | { kind: 'node'; node: GraphNode; grab: Point; start: Point; moved: boolean }
  | {
      kind: 'connect'
      fromId: number
      reconnectKey?: EdgeKey
      lastClient: Point
    }

// The line drawn while dragging a new edge, or an edge's prerequisite end.
type ConnectPreview = {
  fromId: number
  from: Point
  to: Point
  overId: number | null
  reconnectKey?: EdgeKey
}

const { height: H, width: W } = graphNodeDimensions
const ARROW_GAP = 10
const DRAG_THRESHOLD = 4
const NO_EXTRAS: number[] = []
const MINIMAP_W = 140
const MINIMAP_H = 88

const Arrowhead: FC<{ id: string; fill: string }> = ({ fill, id }) => (
  <marker
    id={id}
    markerWidth='10'
    markerHeight='10'
    refX='9'
    refY='5'
    orient='auto'
    markerUnits='userSpaceOnUse'
  >
    <polygon points='0 0, 10 5, 0 10' fill={fill} />
  </marker>
)

const edgePath = (from: Point, to: Point, endOffset = 0) => {
  const x1 = from.x + W
  const y1 = from.y + H / 2
  const x2 = to.x - ARROW_GAP
  const y2 = to.y + H / 2 + endOffset
  const bend = Math.max(72, Math.abs(x2 - x1) * 0.45)
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`
}

const linkEndOffsets = (
  links: { fromKey: string; toKey: string }[],
  byKey: Map<string, GraphNode>,
) => {
  const grouped = new Map<string, typeof links>()
  links.forEach((link) => {
    const bucket = grouped.get(link.toKey) ?? []
    bucket.push(link)
    grouped.set(link.toKey, bucket)
  })
  const offsets = new Map<string, number>()
  grouped.forEach((bucket) => {
    bucket
      .slice()
      .sort(
        (a, b) =>
          (byKey.get(a.fromKey)?.y ?? 0) - (byKey.get(b.fromKey)?.y ?? 0),
      )
      .forEach((link, index) => {
        offsets.set(
          `${link.fromKey}->${link.toKey}`,
          (index - (bucket.length - 1) / 2) * 16,
        )
      })
  })
  return offsets
}

const EnvironmentDependencyGraphSvg: FC<EnvironmentDependencyGraphSvgProps> = ({
  connect,
  edgeStatus,
  edges,
  evaluationNote,
  extraFeatureIds = NO_EXTRAS,
  fitContentRequest = 0,
  focusFeatureRequest = null,
  features,
  onRegisterViewport,
  onCanvasContextMenu,
  onClearSelection,
  onDropFeature,
  onMoveNode,
  onResetLayout,
  onSelectEdge,
  onSelectFeature,
  positions,
  relationshipFocusMode = false,
  selectedEdgeKey = null,
  selectedFeatureId,
  simulationMode = false,
  simulationModifiedIds,
  simulationNodeCaptions,
}) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [preview, setPreview] = useState<ConnectPreview | null>(null)
  const [isPanning, setIsPanning] = useState(false)
  const [hoveredEdge, setHoveredEdge] = useState<EdgeKey | null>(null)
  const [minimapOpen, setMinimapOpen] = useState(true)
  const minimapDrag = useRef(false)

  const states = useMemo(() => featureStateMap(features), [features])
  const layout = useMemo(
    () => buildDependencyGraphLayout(edges, states, extraFeatureIds),
    [edges, states, extraFeatureIds],
  )
  const nodes = useMemo(
    () => layout.nodes.map((node) => ({ ...node, ...positions[node.key] })),
    [layout.nodes, positions],
  )
  const contentBounds = useMemo(() => {
    const { height: nodeH, width: nodeW } = graphNodeDimensions
    if (!nodes.length) {
      return { height: layout.height, width: layout.width }
    }
    let minX = Infinity
    let minY = Infinity
    let maxX = -Infinity
    let maxY = -Infinity
    for (const node of nodes) {
      minX = Math.min(minX, node.x)
      minY = Math.min(minY, node.y)
      maxX = Math.max(maxX, node.x + nodeW)
      maxY = Math.max(maxY, node.y + nodeH)
    }
    const pad = 24
    return {
      height: Math.max(layout.height, maxY - minY + pad * 2),
      width: Math.max(layout.width, maxX - minX + pad * 2),
    }
  }, [layout.height, layout.width, nodes])
  const byKey = useMemo(
    () => new Map(nodes.map((node) => [node.key, node])),
    [nodes],
  )
  const endOffsets = useMemo(
    () => linkEndOffsets(layout.links, byKey),
    [layout.links, byKey],
  )
  const graphViewport = useGraphViewport(
    svgRef,
    contentBounds.width,
    contentBounds.height,
  )
  const lastFitSize = useRef({ h: 0, w: 0 })
  const consumedFocusNonce = useRef<number | null>(null)
  const {
    centerOn,
    fit,
    getViewport,
    panBy,
    setViewport,
    toWorld,
    viewport: viewTransform,
    zoomIn,
    zoomOut,
    zoomPercent,
  } = graphViewport
  useEffect(() => {
    onRegisterViewport?.({
      captureViewport: getViewport,
      fit,
      restoreViewport: setViewport,
    })
    return () => onRegisterViewport?.(null)
  }, [fit, getViewport, onRegisterViewport, setViewport])

  useEffect(() => {
    if (!focusFeatureRequest || relationshipFocusMode) return
    if (consumedFocusNonce.current === focusFeatureRequest.nonce) return
    const node = nodes.find((entry) => entry.id === focusFeatureRequest.featureId)
    if (!node) return
    consumedFocusNonce.current = focusFeatureRequest.nonce
    const { height: nodeH } = graphNodeDimensions
    centerOn(node.x + W / 2, node.y + nodeH / 2, Math.max(viewTransform.k, 0.9))
  }, [
    focusFeatureRequest,
    nodes,
    centerOn,
    viewTransform.k,
    relationshipFocusMode,
  ])

  useEffect(() => {
    if (!fitContentRequest) return
    const id = window.requestAnimationFrame(() => fit())
    return () => window.cancelAnimationFrame(id)
  }, [fit, fitContentRequest])

  useEffect(() => {
    const svg = svgRef.current
    if (!svg || !nodes.length) return
    const observer = new ResizeObserver((entries) => {
      const { height, width } = entries[0]?.contentRect ?? { height: 0, width: 0 }
      if (width < 40 || height < 40) return
      const grew =
        Math.abs(width - lastFitSize.current.w) > 12 ||
        Math.abs(height - lastFitSize.current.h) > 12
      if (!grew && lastFitSize.current.w) return
      lastFitSize.current = { h: height, w: width }
      fit()
    })
    observer.observe(svg)
    return () => observer.disconnect()
  }, [fit, nodes.length, relationshipFocusMode])

  const targetChecks = useMemo(() => {
    if (!preview || !connect) return null
    const { fromId, reconnectKey } = preview
    return new Map(
      nodes.map((node) => [
        node.id,
        reconnectKey
          ? connect.canReconnect(reconnectKey, node.id)
          : connect.canConnect(fromId, node.id),
      ]),
    )
  }, [preview?.fromId, preview?.reconnectKey, connect, nodes]) // eslint-disable-line react-hooks/exhaustive-deps

  const nodeAt = (point: Point, fromId?: number) => {
    const candidates = nodes.filter((node) => node.id !== fromId)
    const inside = candidates.find(
      (node) =>
        point.x >= node.x - 48 &&
        point.x <= node.x + W + 16 &&
        point.y >= node.y - 12 &&
        point.y <= node.y + H + 12,
    )
    if (inside) return inside
    let nearest: (typeof nodes)[number] | undefined
    let best = 72
    candidates.forEach((node) => {
      const dx = point.x - (node.x + W / 2)
      const dy = point.y - (node.y + H / 2)
      const distance = Math.hypot(dx, dy)
      if (distance < best) {
        best = distance
        nearest = node
      }
    })
    return nearest
  }

  const capture = (event: PointerEvent) =>
    svgRef.current?.setPointerCapture(event.pointerId)

  const startPan = (event: PointerEvent<SVGRectElement>) => {
    if (event.button !== 0) return
    const at = { x: event.clientX, y: event.clientY }
    gesture.current = { kind: 'pan', last: at, start: at }
    setIsPanning(true)
    capture(event)
  }

  const startNodeDrag = (event: PointerEvent<SVGGElement>, node: GraphNode) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const world = toWorld(event.clientX, event.clientY)
    gesture.current = {
      grab: { x: world.x - node.x, y: world.y - node.y },
      kind: 'node',
      moved: false,
      node,
      start: { x: event.clientX, y: event.clientY },
    }
    capture(event)
  }

  const startConnect = (
    event: PointerEvent<SVGCircleElement>,
    node: GraphNode,
  ) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const from = { x: node.x + W, y: node.y + H / 2 }
    gesture.current = {
      fromId: node.id,
      kind: 'connect',
      lastClient: { x: event.clientX, y: event.clientY },
    }
    setPreview({ from, fromId: node.id, overId: null, to: from })
    capture(event)
  }

  // Drags the prerequisite end of the selected edge onto another feature.
  const startReconnect = (
    event: PointerEvent<SVGCircleElement>,
    key: EdgeKey,
    dependent: GraphNode,
    at: Point,
  ) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const from = { x: dependent.x + W, y: dependent.y + H / 2 }
    gesture.current = {
      fromId: dependent.id,
      kind: 'connect',
      lastClient: { x: event.clientX, y: event.clientY },
      reconnectKey: key,
    }
    setPreview({ from, fromId: dependent.id, overId: null, reconnectKey: key, to: at })
    capture(event)
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = gesture.current
    if (!current) return
    if (current.kind === 'pan') {
      panBy(event.clientX - current.last.x, event.clientY - current.last.y)
      current.last = { x: event.clientX, y: event.clientY }
      return
    }
    const world = toWorld(event.clientX, event.clientY)
    if (current.kind === 'node') {
      const distance = Math.hypot(
        event.clientX - current.start.x,
        event.clientY - current.start.y,
      )
      if (!current.moved && distance < DRAG_THRESHOLD) return
      current.moved = true
      onMoveNode(current.node.key, {
        x: world.x - current.grab.x,
        y: world.y - current.grab.y,
      })
      return
    }
    if (current.kind !== 'connect') return
    current.lastClient = { x: event.clientX, y: event.clientY }
    const over = nodeAt(world, current.fromId)
    setPreview((previous) =>
      previous && {
        ...previous,
        overId: over && over.id !== current.fromId ? over.id : null,
        to: world,
      },
    )
  }

  const cancelGesture = () => {
    gesture.current = null
    setIsPanning(false)
    setPreview(null)
  }

  const endGesture = () => {
    const current = gesture.current
    gesture.current = null
    setIsPanning(false)
    if (current?.kind === 'pan') {
      const dragged = Math.hypot(
        current.last.x - current.start.x,
        current.last.y - current.start.y,
      )
      if (dragged < DRAG_THRESHOLD) onClearSelection?.()
    }
    if (current?.kind === 'node' && !current.moved) {
      onSelectFeature(current.node.id)
    }
    if (current?.kind === 'connect' && connect) {
      const target =
        preview && nodeAt(preview.to, current.fromId)
      if (target) {
        const { reconnectKey } = current
        const check = reconnectKey
          ? connect.canReconnect(reconnectKey, target.id)
          : connect.canConnect(current.fromId, target.id)
        if (!check.ok) connect.onRefused(check.message)
        else if (reconnectKey) connect.onReconnect(reconnectKey, target.id)
        else connect.onConnect(current.fromId, target.id)
      } else if (preview && connect.onConnectEmpty) {
        const dragged =
          Math.hypot(
            preview.to.x - preview.from.x,
            preview.to.y - preview.from.y,
          ) > 24
        if (dragged) {
          connect.onConnectEmpty(
            current.fromId,
            current.lastClient,
            current.reconnectKey,
          )
        }
      }
    }
    setPreview(null)
  }

  const onDragOver = (event: DragEvent<HTMLDivElement>) => {
    if (onDropFeature && event.dataTransfer.types.includes(FEATURE_DRAG_TYPE)) {
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    }
  }
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    const featureId = Number(event.dataTransfer.getData(FEATURE_DRAG_TYPE))
    if (!onDropFeature || !featureId) return
    event.preventDefault()
    const world = toWorld(event.clientX, event.clientY)
    onDropFeature(featureId, { x: world.x - W / 2, y: world.y - H / 2 })
  }

  const hasSelection = selectedFeatureId !== null || selectedEdgeKey !== null
  const isLinkActive = (fromId: number, toId: number) => {
    if (selectedEdgeKey !== null) return selectedEdgeKey === edgeKey(fromId, toId)
    if (selectedFeatureId === null) return false
    return selectedFeatureId === fromId || selectedFeatureId === toId
  }

  const targetState = (node: GraphNode): TargetState | undefined => {
    if (!preview || !targetChecks || node.id === preview.fromId) return undefined
    const ok = targetChecks.get(node.id)?.ok
    if (preview.overId === node.id) return ok ? 'hovered-valid' : 'hovered-invalid'
    return ok ? 'valid' : 'invalid'
  }
  const hoveredRefusal =
    preview?.overId && targetChecks?.get(preview.overId)
  const refusalText =
    hoveredRefusal && !hoveredRefusal.ok ? hoveredRefusal.message : null

  const { k, x, y } = viewTransform
  const svgBox = svgRef.current?.getBoundingClientRect()
  const viewW = svgBox?.width ?? 1
  const viewH = svgBox?.height ?? 1
  const worldLeft = -x / k
  const worldTop = -y / k
  const worldW = viewW / k
  const worldH = viewH / k
  const miniScale = Math.min(
    (MINIMAP_W - 8) / Math.max(contentBounds.width, 1),
    (MINIMAP_H - 8) / Math.max(contentBounds.height, 1),
  )
  const miniPad = 4
  const viewportBox = {
    height: Math.min(
      MINIMAP_H - miniPad * 2,
      Math.max(10, worldH * miniScale),
    ),
    width: Math.min(
      MINIMAP_W - miniPad * 2,
      Math.max(10, worldW * miniScale),
    ),
    x: Math.min(
      MINIMAP_W - miniPad - 10,
      Math.max(miniPad, miniPad + worldLeft * miniScale),
    ),
    y: Math.min(
      MINIMAP_H - miniPad - 10,
      Math.max(miniPad, miniPad + worldTop * miniScale),
    ),
  }
  viewportBox.width = Math.min(
    viewportBox.width,
    MINIMAP_W - miniPad - viewportBox.x,
  )
  viewportBox.height = Math.min(
    viewportBox.height,
    MINIMAP_H - miniPad - viewportBox.y,
  )

  // The selected edge's prerequisite end, draggable while editing.
  const reconnectHandle = (() => {
    if (!connect || !selectedEdgeKey || preview) return null
    if ((edgeStatus?.(selectedEdgeKey) ?? 'live') === 'removed') return null
    const link = layout.links.find(
      (l) => edgeKey(l.fromId, l.toId) === selectedEdgeKey,
    )
    const from = link && byKey.get(link.fromKey)
    const to = link && byKey.get(link.toKey)
    if (!from || !to) return null
    const at = { x: to.x - ARROW_GAP - 6, y: to.y + H / 2 }
    return (
      <circle
        className='dependency-explorer-handle'
        cx={at.x}
        cy={at.y}
        r={7}
        fill={SELECTED}
        stroke='var(--color-surface-default)'
        strokeWidth={2}
        style={{ cursor: 'crosshair' }}
        onPointerDown={(e) => startReconnect(e, selectedEdgeKey, from, at)}
      >
        <title>
          Drag onto another feature to change what {from.name} requires
        </title>
      </circle>
    )
  })()

  return (
    <div
      className='dependency-explorer-graph border rounded'
      role='region'
      aria-label='Dependency graph'
      onDragOver={onDragOver}
      onDrop={onDrop}
      onContextMenu={(event) => {
        if (!onCanvasContextMenu) return
        event.preventDefault()
        onCanvasContextMenu({ x: event.clientX, y: event.clientY })
      }}
    >
      <div className='dependency-explorer-canvas-wrap'>
      <svg
        ref={svgRef}
        width='100%'
        height='100%'
        className='d-block dependency-explorer-canvas'
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={cancelGesture}
        style={{ cursor: isPanning ? 'grabbing' : 'default', touchAction: 'none' }}
      >
        <defs>
          <pattern
            id='dependency-canvas-dots'
            width='18'
            height='18'
            patternUnits='userSpaceOnUse'
          >
            <circle
              cx='1.5'
              cy='1.5'
              r='1.15'
              fill='var(--color-border-default)'
              opacity='0.55'
            />
          </pattern>
          <Arrowhead id='dependency-arrowhead' fill={EDGE} />
          <Arrowhead id='dependency-arrowhead-active' fill={SELECTED} />
          <Arrowhead id='dependency-arrowhead-added' fill={ADDED_EDGE} />
          <Arrowhead id='dependency-arrowhead-removed' fill={REMOVED_EDGE} />
        </defs>
        <rect
          width='100%'
          height='100%'
          fill='url(#dependency-canvas-dots)'
          onPointerDown={startPan}
          style={{ cursor: isPanning ? 'grabbing' : 'grab' }}
        />
        <g transform={`translate(${x} ${y}) scale(${k})`}>
          {edges.length > 0 && (
            <>
              <text
                x={layout.leftLabelX}
                y={HEADER_Y}
                fill='var(--color-text-secondary)'
                style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em' }}
              >
                DEPENDENT FEATURES
              </text>
              <text
                x={layout.rightLabelX}
                y={HEADER_Y}
                fill='var(--color-text-secondary)'
                style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em' }}
              >
                PREREQUISITES
              </text>
            </>
          )}
          {layout.unconnectedLabelY !== null && (
            <text
              x={layout.leftLabelX}
              y={layout.unconnectedLabelY}
              fill='var(--color-text-secondary)'
              style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em' }}
            >
              ON THE CANVAS, NO RELATIONSHIPS YET
            </text>
          )}
          {layout.links.map((link) => {
            const from = byKey.get(link.fromKey)
            const to = byKey.get(link.toKey)
            if (!from || !to) return null
            const key = edgeKey(link.fromId, link.toId)
            const status = edgeStatus?.(key) ?? 'live'
            const active = isLinkActive(link.fromId, link.toId)
            const d = edgePath(
              from,
              to,
              endOffsets.get(`${link.fromKey}->${link.toKey}`) ?? 0,
            )
            const faded =
              !relationshipFocusMode && hasSelection && !active && status === 'live'
            const label = `${from.name} requires ${to.name}${
              status === 'added'
                ? ', pending addition'
                : status === 'removed'
                ? ', pending removal'
                : ''
            }`
            const hovered = hoveredEdge === key
            const prerequisiteOn =
              states.get(link.toId)?.configured_enabled === true
            const unsatisfiedLive =
              simulationMode && status === 'live' && !prerequisiteOn
            return (
              <g
                key={key}
                className='dependency-explorer-edge'
                role={onSelectEdge ? 'button' : undefined}
                tabIndex={onSelectEdge ? 0 : undefined}
                aria-label={label}
                aria-pressed={onSelectEdge ? selectedEdgeKey === key : undefined}
                onPointerDown={(e) => e.stopPropagation()}
                onPointerEnter={() => setHoveredEdge(key)}
                onPointerLeave={() =>
                  setHoveredEdge((current) => (current === key ? null : current))
                }
                onClick={onSelectEdge ? () => onSelectEdge(key) : undefined}
                onKeyDown={
                  onSelectEdge
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onSelectEdge(key)
                        }
                      }
                    : undefined
                }
                style={onSelectEdge ? { cursor: 'pointer' } : undefined}
              >
                <title>{label}</title>
                {/* Wide, invisible hit area, so thin edges are easy to click. */}
                <path d={d} fill='none' stroke='transparent' strokeWidth={20} />
                <path
                  d={d}
                  fill='none'
                  stroke={
                    faded
                      ? MUTED_EDGE
                      : unsatisfiedLive
                        ? EDGE_UNSATISFIED
                        : edgeStroke(status, active || hovered)
                  }
                  strokeWidth={
                    active || hovered || unsatisfiedLive ? 3.5 : 2.5
                  }
                  strokeDasharray={
                    unsatisfiedLive ? '4 3' : edgeDash(status)
                  }
                  opacity={faded ? 0.35 : 1}
                  markerEnd={edgeMarker(status, active)}
                />
              </g>
            )
          })}
          {nodes.map((node) => {
            const state = states.get(node.id)
            // One layer deep: a feature others require can't require one.
            const canTakePrerequisite =
              !!connect && (state?.dependent_count ?? 0) === 0
            return (
              <GraphNodeView
                key={node.key}
                node={node}
                state={state}
                selected={selectedFeatureId === node.id}
                target={targetState(node)}
                simulationModified={simulationModifiedIds?.has(node.id)}
                simulationCaption={simulationNodeCaptions?.get(node.id)}
                onPointerDown={(e) => startNodeDrag(e, node)}
                onActivate={() => onSelectFeature(node.id)}
                onHandlePointerDown={
                  canTakePrerequisite ? (e) => startConnect(e, node) : undefined
                }
              />
            )
          })}
          {reconnectHandle}
          {preview && (
            <path
              d={`M ${preview.from.x} ${preview.from.y} L ${preview.to.x} ${preview.to.y}`}
              stroke={ADDED_EDGE}
              strokeWidth={2}
              strokeDasharray='6 4'
              markerEnd='url(#dependency-arrowhead-added)'
              pointerEvents='none'
            />
          )}
        </g>
      </svg>
      {nodes.length > 0 && (
        <div className='dependency-explorer-minimap'>
          <button
            type='button'
            className='dependency-explorer-minimap-toggle'
            onClick={() => setMinimapOpen((open) => !open)}
            aria-expanded={minimapOpen}
            aria-label={minimapOpen ? 'Hide minimap' : 'Show minimap'}
          >
            {minimapOpen ? 'Hide' : 'Map'}
          </button>
          {minimapOpen && (
            <svg
              className='dependency-explorer-minimap-svg'
              width={MINIMAP_W}
              height={MINIMAP_H}
              viewBox={`0 0 ${MINIMAP_W} ${MINIMAP_H}`}
              role='img'
              aria-label='Graph overview. Drag to pan the canvas.'
              onPointerDown={(event) => {
                minimapDrag.current = true
                event.currentTarget.setPointerCapture(event.pointerId)
                const rect = event.currentTarget.getBoundingClientRect()
                const mx = (event.clientX - rect.left - 4) / miniScale
                const my = (event.clientY - rect.top - 4) / miniScale
                setViewport({
                  k,
                  x: viewW / 2 - mx * k,
                  y: viewH / 2 - my * k,
                })
              }}
              onPointerMove={(event) => {
                if (!minimapDrag.current) return
                const rect = event.currentTarget.getBoundingClientRect()
                const mx = (event.clientX - rect.left - 4) / miniScale
                const my = (event.clientY - rect.top - 4) / miniScale
                setViewport({
                  k,
                  x: viewW / 2 - mx * k,
                  y: viewH / 2 - my * k,
                })
              }}
              onPointerUp={() => {
                minimapDrag.current = false
              }}
              onPointerCancel={() => {
                minimapDrag.current = false
              }}
            >
              <defs>
                <clipPath id='dependency-minimap-clip'>
                  <rect
                    x={miniPad}
                    y={miniPad}
                    width={MINIMAP_W - miniPad * 2}
                    height={MINIMAP_H - miniPad * 2}
                    rx={3}
                  />
                </clipPath>
              </defs>
              <g clipPath='url(#dependency-minimap-clip)'>
                <g
                  transform={`translate(${miniPad} ${miniPad}) scale(${miniScale})`}
                >
                  {layout.links.map((link) => {
                    const from = byKey.get(link.fromKey)
                    const to = byKey.get(link.toKey)
                    if (!from || !to) return null
                    return (
                      <line
                        key={`${link.fromKey}-${link.toKey}`}
                        x1={from.x + W}
                        y1={from.y + H / 2}
                        x2={to.x}
                        y2={to.y + H / 2}
                        stroke='var(--color-text-secondary)'
                        strokeWidth={8}
                      />
                    )
                  })}
                  {nodes.map((node) => (
                    <rect
                      key={node.key}
                      x={node.x}
                      y={node.y}
                      width={W}
                      height={H}
                      rx={6}
                      fill='var(--color-text-default)'
                      opacity={0.55}
                    />
                  ))}
                </g>
                <rect
                  className='dependency-explorer-minimap-viewport'
                  x={viewportBox.x}
                  y={viewportBox.y}
                  width={viewportBox.width}
                  height={viewportBox.height}
                  rx={2}
                  fill='var(--color-bg-action, #6837fc)'
                  fillOpacity={0.16}
                  stroke='var(--color-bg-action, #6837fc)'
                  strokeWidth={2}
                  pointerEvents='none'
                />
              </g>
            </svg>
          )}
        </div>
      )}
        <GraphCanvasControls
          zoomPercent={zoomPercent}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onFit={fit}
          onResetLayout={onResetLayout}
          canResetLayout={Object.keys(positions).length > 0}
        />
      </div>
      <div className='dependency-explorer-status-bar' aria-live='polite'>
        {refusalText ? (
          <span className='small text-danger'>{refusalText}</span>
        ) : (
          <>
            {(['enabled', 'disabled', 'blocked'] as const).map((s) => (
              <span key={s} className='d-flex align-items-center gap-1 small'>
                <span
                  className='rounded-circle d-inline-block'
                  style={{
                    backgroundColor: statusColour[s],
                    height: 8,
                    width: 8,
                  }}
                  aria-hidden
                />
                {statusLabel(s)}
              </span>
            ))}
            {edgeStatus && (
              <>
                <span className='small' style={{ color: ADDED_EDGE }}>
                  Pending addition
                </span>
                <span className='small' style={{ color: REMOVED_EDGE }}>
                  Pending removal
                </span>
              </>
            )}
            <span className='text-muted small ms-auto'>
              {evaluationNote || 'Environment-level evaluation'}
            </span>
          </>
        )}
      </div>
    </div>
  )
}

export default EnvironmentDependencyGraphSvg
