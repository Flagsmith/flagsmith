import { FC, useMemo } from 'react'
import { DependencyEdge } from 'common/types/responses'
import {
  HEADER_Y,
  buildDependencyGraphLayout,
  graphNodeDimensions,
} from './environmentDependencyLayout'
import {
  countNoun,
  featureStateMap,
  statusLabel,
  type EffectiveDependencyStatus,
} from './dependencyExplorerUtils'
import type { FeatureEnvironmentDependencyState } from 'common/types/responses'

type EnvironmentDependencyGraphSvgProps = {
  edges: DependencyEdge[]
  features?: FeatureEnvironmentDependencyState[]
  selectedFeatureId: number | null
  onSelectFeature: (featureId: number) => void
}

const statusStroke: Record<EffectiveDependencyStatus, string> = {
  enabled: 'var(--bs-success, #28a745)',
  disabled: 'var(--bs-secondary, #6c757d)',
  blocked: 'var(--bs-warning, #fd7e14)',
  unknown: '#adb5bd',
}

const EnvironmentDependencyGraphSvg: FC<EnvironmentDependencyGraphSvgProps> = ({
  edges,
  features,
  onSelectFeature,
  selectedFeatureId,
}) => {
  const states = useMemo(() => featureStateMap(features), [features])
  const layout = useMemo(
    () => buildDependencyGraphLayout(edges, states),
    [edges, states],
  )
  const positions = useMemo(
    () => new Map(layout.nodes.map((node) => [node.key, node])),
    [layout.nodes],
  )

  if (!edges.length) {
    return null
  }

  const isLinkHighlighted = (fromId: number, toId: number) => {
    if (selectedFeatureId === null) {
      return true
    }
    return selectedFeatureId === fromId || selectedFeatureId === toId
  }

  return (
    <div
      className='dependency-explorer-graph border rounded mb-3 overflow-auto'
      role='region'
      aria-label='Dependency graph'
    >
      <svg
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className='d-block mx-auto'
      >
        <text
          x={layout.leftLabelX}
          y={HEADER_Y}
          fill='currentColor'
          className='text-muted'
          style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em' }}
        >
          DEPENDENT FEATURES
        </text>
        <text
          x={layout.rightLabelX}
          y={HEADER_Y}
          fill='currentColor'
          className='text-muted'
          style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em' }}
        >
          PREREQUISITES
        </text>
        <defs>
          <marker
            id='dependency-arrowhead'
            markerWidth='8'
            markerHeight='8'
            refX='7'
            refY='4'
            orient='auto'
          >
            <polygon points='0 0, 8 4, 0 8' fill='#6c757d' />
          </marker>
          <marker
            id='dependency-arrowhead-active'
            markerWidth='8'
            markerHeight='8'
            refX='7'
            refY='4'
            orient='auto'
          >
            <polygon points='0 0, 8 4, 0 8' fill='#6610f2' />
          </marker>
        </defs>
        {layout.links.map((link) => {
          const from = positions.get(link.fromKey)
          const to = positions.get(link.toKey)
          if (!from || !to) {
            return null
          }
          const highlighted = isLinkHighlighted(link.fromId, link.toId)
          const x1 = from.x + graphNodeDimensions.width
          const y1 = from.y + graphNodeDimensions.height / 2
          const x2 = to.x - 8
          const y2 = to.y + graphNodeDimensions.height / 2
          const cx = (x1 + x2) / 2
          return (
            <path
              key={`${link.fromKey}-${link.toKey}`}
              d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
              fill='none'
              stroke={highlighted ? '#6610f2' : '#ced4da'}
              strokeWidth={highlighted ? 2 : 1.25}
              opacity={
                selectedFeatureId === null ? 1 : highlighted ? 1 : 0.28
              }
              markerEnd={
                highlighted
                  ? 'url(#dependency-arrowhead-active)'
                  : 'url(#dependency-arrowhead)'
              }
            />
          )
        })}
        {layout.nodes.map((node) => {
          const state = states.get(node.id)
          const status: EffectiveDependencyStatus =
            state?.effective_status ?? 'unknown'
          const selected = selectedFeatureId === node.id
          const dependents = state?.dependent_count ?? 0
          return (
            <g
              key={node.key}
              tabIndex={0}
              role='button'
              aria-label={`${node.name}, ${statusLabel(status)}`}
              className='dependency-explorer-node'
              onClick={() => onSelectFeature(node.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onSelectFeature(node.id)
                }
              }}
            >
              <title>{node.name}</title>
              <rect
                x={node.x}
                y={node.y}
                width={graphNodeDimensions.width}
                height={graphNodeDimensions.height}
                rx={10}
                fill='#fff'
                stroke={selected ? '#6610f2' : statusStroke[status]}
                strokeWidth={selected ? 2.5 : 1.5}
              />
              <circle
                cx={node.x + 14}
                cy={node.y + graphNodeDimensions.height / 2}
                r={5}
                fill={statusStroke[status]}
              />
              <text
                x={node.x + 26}
                y={node.y + 24}
                fill='#212529'
                style={{ fontSize: 13, fontWeight: 600 }}
              >
                {node.name.length > 24
                  ? `${node.name.slice(0, 22)}…`
                  : node.name}
              </text>
              <text
                x={node.x + 26}
                y={node.y + 42}
                fill='#6c757d'
                style={{ fontSize: 11 }}
              >
                {statusLabel(status)}
                {dependents
                  ? ` · ${countNoun(dependents, 'dependent', 'dependents')}`
                  : ''}
              </text>
            </g>
          )
        })}
      </svg>
      <div className='d-flex flex-wrap gap-3 px-3 py-2 border-top'>
        {(['enabled', 'disabled', 'blocked', 'unknown'] as const).map((s) => (
          <span key={s} className='d-flex align-items-center gap-1 small'>
            <span
              className='rounded-circle d-inline-block'
              style={{
                width: 8,
                height: 8,
                backgroundColor: statusStroke[s],
              }}
              aria-hidden
            />
            {statusLabel(s)}
          </span>
        ))}
        <span className='text-muted small ms-auto'>
          Arrows: dependent → prerequisite
        </span>
      </div>
    </div>
  )
}

export default EnvironmentDependencyGraphSvg