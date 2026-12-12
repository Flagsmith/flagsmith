import { FC } from 'react'
import Button from 'components/base/forms/Button'
import type { SimulationImpactAnalysis } from './dependencySimulation'
import { statusLabel } from './dependencyExplorerUtils'

type SimulationSummaryPanelProps = {
  impact: SimulationImpactAnalysis
  onFocusAffected: () => void
  onReset: () => void
  onSelectFeature: (featureId: number) => void
}

const SimulationSummaryPanel: FC<SimulationSummaryPanelProps> = ({
  impact,
  onFocusAffected,
  onReset,
  onSelectFeature,
}) => (
  <div className='dependency-explorer-simulation-summary'>
    <h6 className='dependency-explorer-feature-details-heading'>Simulation results</h6>
    <p className='text-muted small mb-3'>
      Environment-level configuration only. Identity and segment overrides are not
      evaluated.
    </p>
    <dl className='dependency-explorer-feature-details-metrics'>
      <div>
        <dt>Modified flags</dt>
        <dd>{impact.modifiedCount}</dd>
      </div>
      <div>
        <dt>Newly blocked</dt>
        <dd>{impact.newlyBlocked.length}</dd>
      </div>
      <div>
        <dt>Newly unblocked</dt>
        <dd>{impact.newlyUnblocked.length}</dd>
      </div>
      <div>
        <dt>Effective changes</dt>
        <dd>{impact.totalEffectiveChanges}</dd>
      </div>
    </dl>
    {!!impact.newlyBlocked.length && (
      <section className='dependency-explorer-feature-details-section'>
        <h6 className='dependency-explorer-feature-details-heading'>Newly blocked</h6>
        <ul className='list-unstyled mb-0'>
          {impact.newlyBlocked.map((item) => (
            <li key={item.id}>
              <button
                type='button'
                className='dependency-explorer-feature-details-dependent'
                onClick={() => onSelectFeature(item.id)}
              >
                <span>
                  {item.name} · {statusLabel(item.liveEffective)} →{' '}
                  {statusLabel(item.simulatedEffective)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    )}
  <div className='dependency-explorer-feature-details-actions'>
      <Button
        theme='primary'
        className='w-100'
        disabled={impact.modifiedCount === 0}
        onClick={onFocusAffected}
      >
        Focus affected features
      </Button>
      <Button theme='outline' className='w-100' onClick={onReset}>
        Reset simulation
      </Button>
    </div>
  </div>
)

export default SimulationSummaryPanel