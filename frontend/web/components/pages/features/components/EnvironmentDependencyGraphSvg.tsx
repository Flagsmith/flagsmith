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
import { Point, useGraphViewport } from './useGraphViewport'

export type GraphConnect = {
  canConnect: (featureId: number, prerequisiteId: number) => ConnectCheck
  onConnect: (featureId: number, prerequisiteId: number) => void
  canReconnect: (key: EdgeKey, prerequisiteId: number) => ConnectCheck
  onReconnect: (key: EdgeKey, prerequisiteId: number) => void
  onRefused: (message: string) => void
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
  // Taller canvas, for the full-screen workspace.
  maxCanvasHeight?: number
}

type Gesture =
  | { kind: 'pan'; last: Point }
  | { kind: 'node'; node: GraphNode; grab: Point; start: Point; moved: boolean }
  | { kind: 'connect'; fromId: number; reconnectKey?: EdgeKey }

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
const MAX_CANVAS_HEIGHT = 520
const MIN_CANVAS_HEIGHT = 260
const NO_EXTRAS: number[] = []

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

const edgePath = (from: Point, to: Point) => {
  const x1 = from.x + W
  const y1 = from.y + H / 2
  const x2 = to.x - ARROW_GAP
  const y2 = to.y + H / 2
  const bend = Math.max(60, Math.abs(x2 - x1) / 2)
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`
}

const EnvironmentDependencyGraphSvg: FC<EnvironmentDependencyGraphSvgProps> = ({
  connect,
  edgeStatus,
  edges,
  extraFeatureIds = NO_EXTRAS,
  features,
  onDropFeature,
  onMoveNode,
  onResetLayout,
  onSelectEdge,
  onSelectFeature,
  positions,
  maxCanvasHeight = MAX_CANVAS_HEIGHT,
  selectedEdgeKey = null,
  selectedFeatureId,
}) => {
  const svgRef = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const [preview, setPreview] = useState<ConnectPreview | null>(null)
  const [isPanning, setIsPanning] = useState(false)

  const states = useMemo(() => featureStateMap(features), [features])
  const layout = useMemo(
    () => buildDependencyGraphLayout(edges, states, extraFeatureIds),
    [edges, states, extraFeatureIds],
  )
  const nodes = useMemo(
    () => layout.nodes.map((node) => ({ ...node, ...positions[node.key] })),
    [layout.nodes, positions],
  )
  const byKey = useMemo(
    () => new Map(nodes.map((node) => [node.key, node])),
    [nodes],
  )
  const viewport = useGraphViewport(svgRef, layout.width, layout.height)
  const canvasHeight = Math.min(
    maxCanvasHeight,
    Math.max(MIN_CANVAS_HEIGHT, layout.height + 32),
  )

  // Fit once, when the graph first has something to show. Refitting on every
  // draft change would move the canvas under the user's pointer.
  const hasFitted = useRef(false)
  const hasNodes = nodes.length > 0
  const { fit } = viewport
  useEffect(() => {
    if (!hasNodes || hasFitted.current) return
    hasFitted.current = true
    fit()
  }, [hasNodes, fit])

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

  const nodeAt = (point: Point) =>
    nodes.find(
      (node) =>
        point.x >= node.x &&
        point.x <= node.x + W &&
        point.y >= node.y &&
        point.y <= node.y + H,
    )

  const capture = (event: PointerEvent) =>
    svgRef.current?.setPointerCapture(event.pointerId)

  const startPan = (event: PointerEvent<SVGRectElement>) => {
    if (event.button !== 0) return
    gesture.current = { kind: 'pan', last: { x: event.clientX, y: event.clientY } }
    setIsPanning(true)
    capture(event)
  }

  const startNodeDrag = (event: PointerEvent<SVGGElement>, node: GraphNode) => {
    if (event.button !== 0) return
    event.stopPropagation()
    const world = viewport.toWorld(event.clientX, event.clientY)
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
    gesture.current = { fromId: node.id, kind: 'connect' }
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
    gesture.current = { fromId: dependent.id, kind: 'connect', reconnectKey: key }
    setPreview({ from, fromId: dependent.id, overId: null, reconnectKey: key, to: at })
    capture(event)
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = gesture.current
    if (!current) return
    if (current.kind === 'pan') {
      viewport.panBy(event.clientX - current.last.x, event.clientY - current.last.y)
      current.last = { x: event.clientX, y: event.clientY }
      return
    }
    const world = viewport.toWorld(event.clientX, event.clientY)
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
    const over = nodeAt(world)
    setPreview((previous) =>
      previous && {
        ...previous,
        overId: over && over.id !== current.fromId ? over.id : null,
        to: world,
      },
    )
  }

  const endGesture = () => {
    const current = gesture.current
    gesture.current = null
    setIsPanning(false)
    if (current?.kind === 'node' && !current.moved) {
      onSelectFeature(current.node.id)
    }
    if (current?.kind === 'connect' && preview?.overId && connect) {
      const { reconnectKey } = current
      const check = reconnectKey
        ? connect.canReconnect(reconnectKey, preview.overId)
        : connect.canConnect(current.fromId, preview.overId)
      if (!check.ok) connect.onRefused(check.message)
      else if (reconnectKey) connect.onReconnect(reconnectKey, preview.overId)
      else connect.onConnect(current.fromId, preview.overId)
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
    const world = viewport.toWorld(event.clientX, event.clientY)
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

  const { k, x, y } = viewport.viewport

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
      className='dependency-explorer-graph border rounded mb-3'
      role='region'
      aria-label='Dependency graph'
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <div className='d-flex flex-wrap align-items-center gap-2 px-2 py-1 border-bottom'>
        <span className='small text-muted me-auto'>
          {connect
            ? 'Drag a node’s handle onto the feature it should require, or a selected arrow’s end to change it. Drag the background to pan, scroll to zoom.'
            : 'Drag nodes to rearrange, the background to pan, scroll to zoom.'}
        </span>
        <GraphCanvasControls
          zoomPercent={viewport.zoomPercent}
          onZoomIn={viewport.zoomIn}
          onZoomOut={viewport.zoomOut}
          onFit={viewport.fit}
          onResetLayout={onResetLayout}
          canResetLayout={Object.keys(positions).length > 0}
        />
      </div>
      <svg
        ref={svgRef}
        width='100%'
        height={canvasHeight}
        className='d-block dependency-explorer-canvas'
        onPointerMove={onPointerMove}
        onPointerUp={endGesture}
        onPointerCancel={endGesture}
        style={{ cursor: isPanning ? 'grabbing' : 'default', touchAction: 'none' }}
      >
        <defs>
          <Arrowhead id='dependency-arrowhead' fill={EDGE} />
          <Arrowhead id='dependency-arrowhead-active' fill={SELECTED} />
          <Arrowhead id='dependency-arrowhead-added' fill={ADDED_EDGE} />
          <Arrowhead id='dependency-arrowhead-removed' fill={REMOVED_EDGE} />
        </defs>
        <rect
          width='100%'
          height='100%'
          fill='transparent'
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
            const d = edgePath(from, to)
            const faded = hasSelection && !active && status === 'live'
            const label = `${from.name} requires ${to.name}${
              status === 'added'
                ? ', pending addition'
                : status === 'removed'
                ? ', pending removal'
                : ''
            }`
            return (
              <g
                key={key}
                className='dependency-explorer-edge'
                role={onSelectEdge ? 'button' : undefined}
                tabIndex={onSelectEdge ? 0 : undefined}
                aria-label={label}
                aria-pressed={onSelectEdge ? selectedEdgeKey === key : undefined}
                onPointerDown={(e) => e.stopPropagation()}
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
                <path d={d} fill='none' stroke='transparent' strokeWidth={14} />
                <path
                  d={d}
                  fill='none'
                  stroke={faded ? MUTED_EDGE : edgeStroke(status, active)}
                  strokeWidth={active ? 3 : 1.75}
                  strokeDasharray={edgeDash(status)}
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
      <div
        className='d-flex flex-wrap align-items-center gap-3 px-3 py-2 border-top'
        aria-live='polite'
      >
        {refusalText ? (
          <span className='small text-danger'>{refusalText}</span>
        ) : (
          <>
            {(['enabled', 'disabled', 'blocked', 'unknown'] as const).map((s) => (
              <span key={s} className='d-flex align-items-center gap-1 small'>
                <span
                  className='rounded-circle d-inline-block'
                  style={{
                    backgroundColor: s === 'unknown' ? 'transparent' : statusColour[s],
                    border: `1px solid ${statusColour[s]}`,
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
                  - - Pending addition
                </span>
                <span className='small' style={{ color: REMOVED_EDGE }}>
                  ··· Pending removal
                </span>
              </>
            )}
            <span className='text-muted small ms-auto'>
              Arrows: dependent → prerequisite it requires
            </span>
          </>
        )}
      </div>
    </div>
  )
}

export default EnvironmentDependencyGraphSvg
