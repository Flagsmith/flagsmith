import { FC, PointerEvent } from 'react'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { GraphNode, graphNodeDimensions } from './environmentDependencyLayout'
import {
  countNoun,
  statusLabel,
  type EffectiveDependencyStatus,
} from './dependencyExplorerUtils'
import {
  SELECTED,
  SIMULATION_MODIFIED,
  VALID_TARGET,
  statusColour,
} from './graphTheme'

// While a connection is dragged, whether this node could be its prerequisite.
export type TargetState = 'valid' | 'invalid' | 'hovered-valid' | 'hovered-invalid'

type GraphNodeViewProps = {
  node: GraphNode
  state: FeatureEnvironmentDependencyState | undefined
  selected: boolean
  target?: TargetState
  // Present where the node can take a prerequisite by dragging its handle.
  onHandlePointerDown?: (event: PointerEvent<SVGCircleElement>) => void
  onPointerDown: (event: PointerEvent<SVGGElement>) => void
  onActivate: () => void
  simulationModified?: boolean
  simulationCaption?: string | null
}

const { height: H, width: W } = graphNodeDimensions

const GraphNodeView: FC<GraphNodeViewProps> = ({
  node,
  onActivate,
  onHandlePointerDown,
  onPointerDown,
  selected,
  simulationCaption,
  simulationModified,
  state,
  target,
}) => {
  const status: EffectiveDependencyStatus = state?.effective_status ?? 'unknown'
  const counts =
    node.column === 'prerequisite'
      ? countNoun(state?.dependent_count ?? 0, 'dependent', 'dependents')
      : countNoun(state?.prerequisite_count ?? 0, 'prerequisite', 'prerequisites')
  const isTarget = target === 'valid' || target === 'hovered-valid'
  const stroke = target?.startsWith('hovered')
    ? isTarget
      ? VALID_TARGET
      : 'var(--color-icon-danger)'
    : selected
      ? SELECTED
      : simulationModified
        ? SIMULATION_MODIFIED
        : statusColour[status]
  return (
    <g
      tabIndex={0}
      role='button'
      aria-pressed={selected}
      aria-label={`${node.name}, ${statusLabel(status)}, ${counts}`}
      className='dependency-explorer-node'
      opacity={target === 'invalid' ? 0.4 : 1}
      onPointerDown={onPointerDown}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onActivate()
        }
      }}
      style={{ cursor: 'grab' }}
    >
      <title>{node.name}</title>
      <rect
        x={node.x}
        y={node.y}
        width={W}
        height={H}
        rx={10}
        fill='var(--color-surface-default)'
        stroke={stroke}
        strokeWidth={
          selected || target?.startsWith('hovered') || simulationModified
            ? 3
            : 1.5
        }
        strokeDasharray={
          isTarget && !target?.startsWith('hovered')
            ? '5 3'
            : simulationModified
              ? '6 3'
              : status === 'unknown'
                ? '4 3'
                : undefined
        }
      />
      <circle
        cx={node.x + 14}
        cy={node.y + H / 2}
        r={5}
        fill={status === 'unknown' ? 'none' : statusColour[status]}
        stroke={statusColour[status]}
      />
      <text
        x={node.x + 26}
        y={node.y + 22}
        fill='var(--color-text-default)'
        style={{ fontSize: 13, fontWeight: 600, pointerEvents: 'none' }}
      >
        {node.name.length > 22 ? `${node.name.slice(0, 20)}…` : node.name}
      </text>
      <text
        x={node.x + 26}
        y={node.y + H - 12}
        fill='var(--color-text-secondary)'
        style={{ fontSize: 11, pointerEvents: 'none' }}
      >
        {simulationCaption ?? `${statusLabel(status)} · ${counts}`}
      </text>
      {onHandlePointerDown && (
        <circle
          className='dependency-explorer-handle'
          cx={node.x + W}
          cy={node.y + H / 2}
          r={7}
          fill='var(--color-surface-default)'
          stroke={SELECTED}
          strokeWidth={2}
          onPointerDown={onHandlePointerDown}
          style={{ cursor: 'crosshair' }}
        >
          <title>Drag to a feature that {node.name} should require</title>
        </circle>
      )}
    </g>
  )
}

export default GraphNodeView
