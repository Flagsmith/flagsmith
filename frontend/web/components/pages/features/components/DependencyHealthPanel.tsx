import { FC, useMemo } from 'react'
import Button from 'components/base/forms/Button'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { LayoutEdge } from './environmentDependencyLayout'
import { countNoun } from './dependencyExplorerUtils'
import { statusColour } from './graphTheme'

type DependencyHealthPanelProps = {
  features: FeatureEnvironmentDependencyState[]
  edges: LayoutEdge[]
  onSelectFeature: (featureId: number) => void
}

const DependencyHealthPanel: FC<DependencyHealthPanelProps> = ({
  edges,
  features,
  onSelectFeature,
}) => {
  const blocked = features.filter((feature) => feature.effective_status === 'blocked')
  const mostDependedOn = useMemo(() => {
    const counts = new Map<number, number>()
    const seenPairs = new Set<string>()
    edges.forEach((edge) => {
      const pairKey = `${edge.feature.id}:${edge.prerequisite.id}`
      if (seenPairs.has(pairKey)) return
      seenPairs.add(pairKey)
      counts.set(
        edge.prerequisite.id,
        (counts.get(edge.prerequisite.id) ?? 0) + 1,
      )
    })
    let best: { id: number; count: number } | null = null
    counts.forEach((count, id) => {
      if (!best || count > best.count) best = { count, id }
    })
    return best
      ? {
          feature: features.find((feature) => feature.id === best!.id),
          count: best.count,
        }
      : null
  }, [edges, features])

  return (
    <div className='dependency-explorer-health'>
      <div
        className={`dependency-explorer-health-card ${
          blocked.length ? 'dependency-explorer-health-card--warn' : ''
        }`}
      >
        <div className='d-flex align-items-center gap-2'>
          <span
            className='rounded-circle d-inline-block flex-shrink-0'
            style={{
              backgroundColor: blocked.length
                ? statusColour.blocked
                : statusColour.enabled,
              height: 8,
              width: 8,
            }}
            aria-hidden
          />
          <strong>
            {blocked.length
              ? `${blocked.length} blocked ${
                  blocked.length === 1 ? 'feature' : 'features'
                }`
              : '0 blocked features'}
          </strong>
        </div>
        <p className='text-muted small mb-0 mt-1'>Environment-level status</p>
      </div>
      {mostDependedOn?.feature && (
        <div className='mt-3'>
          <div className='text-muted small text-uppercase mb-1'>
            Most depended-on
          </div>
          <div className='fw-semibold'>{mostDependedOn.feature.name}</div>
          <p className='text-muted small mt-2 mb-3'>
            {countNoun(
              mostDependedOn.count,
              'direct dependent',
              'direct dependents',
            )}
          </p>
          <Button
            theme='outline'
            size='small'
            className='w-100'
            onClick={() => onSelectFeature(mostDependedOn.feature!.id)}
          >
            Select feature
          </Button>
        </div>
      )}
      {!edges.length && (
        <p className='text-muted small mb-0'>
          Select a feature or add a relationship to inspect it here.
        </p>
      )}
    </div>
  )
}

export default DependencyHealthPanel
