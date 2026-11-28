import { FC, useMemo } from 'react'
import Button from 'components/base/forms/Button'
import { DependencyEdge } from 'common/types/responses'
import { buildDependencyGraphLayout } from './environmentDependencyLayout'

type EnvironmentDependencyGraphSvgProps = {
  edges: DependencyEdge[]
  onSelectFeature: (featureId: number) => void
}

const EnvironmentDependencyGraphSvg: FC<EnvironmentDependencyGraphSvgProps> = ({
  edges,
  onSelectFeature,
}) => {
  const layout = useMemo(() => buildDependencyGraphLayout(edges), [edges])
  const positions = useMemo(
    () => new Map(layout.nodes.map((node) => [node.id, node])),
    [layout.nodes],
  )

  if (!edges.length) {
    return null
  }

  return (
    <div
      className='dependency-explorer-graph border rounded-lg bg-light mb-3 overflow-auto'
      role='img'
      aria-label='Diagram of feature prerequisite relationships. Arrows run from dependent flags to prerequisites.'
    >
      <svg
        width={layout.width}
        height={layout.height}
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        className='d-block'
      >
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
        </defs>
        {layout.links.map((link) => {
          const from = positions.get(link.fromId)
          const to = positions.get(link.toId)
          if (!from || !to) {
            return null
          }
          const x1 = from.x + 120
          const y1 = from.y + 14
          const x2 = to.x - 8
          const y2 = to.y + 14
          return (
            <line
              key={`${link.fromId}-${link.toId}`}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke='#6c757d'
              strokeWidth={1.5}
              markerEnd='url(#dependency-arrowhead)'
            />
          )
        })}
        {layout.nodes.map((node) => (
          <g key={node.id}>
            <rect
              x={node.x}
              y={node.y}
              width={120}
              height={28}
              rx={6}
              fill='#fff'
              stroke='#dee2e6'
            />
            <foreignObject
              x={node.x}
              y={node.y}
              width={120}
              height={28}
            >
              <div
                xmlns='http://www.w3.org/1999/xhtml'
                className='d-flex align-items-center h-100 px-2'
              >
                <Button
                  type='button'
                  theme='text'
                  size='xxSmall'
                  className='text-truncate p-0'
                  onClick={() => onSelectFeature(node.id)}
                  aria-label={`Open feature ${node.name}`}
                >
                  {node.name}
                </Button>
              </div>
            </foreignObject>
          </g>
        ))}
      </svg>
      <p className='text-muted small px-3 pb-2 mb-0'>
        Arrows: dependent flag → prerequisite (required flag).
      </p>
    </div>
  )
}

export default EnvironmentDependencyGraphSvg