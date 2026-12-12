import { FC, useMemo, useState } from 'react'
import Button from 'components/base/forms/Button'
import { LeftPanelIcon } from './ExplorerIcons'
import Switch from 'components/Switch'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { statusLabel } from './dependencyExplorerUtils'
import type { ConfiguredOverrides } from './dependencySimulation'
import { statusColour } from './graphTheme'
import { filterPalette } from './explorerCreate'

type SimulationFilter =
  | 'all'
  | 'modified'
  | 'blocked'
  | 'prerequisites'
  | 'dependents'

type SimulationPaletteProps = {
  liveFeatures: FeatureEnvironmentDependencyState[]
  simulatedFeatures: FeatureEnvironmentDependencyState[]
  connectedIds: Set<number>
  overrides: ConfiguredOverrides
  onToggleConfigured: (featureId: number, enabled: boolean) => void
  onSelect: (featureId: number) => void
  onResetFeature: (featureId: number) => void
  onCollapse?: () => void
  search?: string
}

const SimulationPalette: FC<SimulationPaletteProps> = ({
  connectedIds,
  liveFeatures,
  onCollapse,
  onResetFeature,
  onSelect,
  onToggleConfigured,
  overrides,
  search = '',
  simulatedFeatures,
}) => {
  const [filter, setFilter] = useState<SimulationFilter>('all')
  const simulatedById = useMemo(
    () => new Map(simulatedFeatures.map((f) => [f.id, f])),
    [simulatedFeatures],
  )
  const visible = useMemo(() => {
    let list = filterPalette(liveFeatures, search, connectedIds, 'all')
    if (filter === 'modified') {
      list = list.filter((f) => f.id in overrides)
    } else if (filter === 'blocked') {
      list = list.filter(
        (f) => simulatedById.get(f.id)?.effective_status === 'blocked',
      )
    } else if (filter === 'prerequisites') {
      list = list.filter((f) => (f.dependent_count ?? 0) > 0)
    } else if (filter === 'dependents') {
      list = list.filter((f) => (f.prerequisite_count ?? 0) > 0)
    }
    return list.sort((a, b) => a.name.localeCompare(b.name))
  }, [connectedIds, filter, liveFeatures, overrides, search, simulatedById])

  return (
    <aside
      className='dependency-explorer-palette dependency-explorer-palette--simulate'
      aria-label='Simulate flag states'
    >
      <div className='dependency-explorer-sidebar-header'>
        <h6 className='mb-0'>Simulate flag states</h6>
        {onCollapse && (
          <Button
            theme='text'
            size='xSmall'
            onClick={onCollapse}
            aria-label='Collapse feature list'
          >
            <LeftPanelIcon width={16} height={16} />
          </Button>
        )}
      </div>
      <select
        className='form-select form-select-sm mb-2'
        value={filter}
        onChange={(e) => setFilter(e.target.value as SimulationFilter)}
        aria-label='Filter features for simulation'
      >
        <option value='all'>All features</option>
        <option value='prerequisites'>Prerequisite features</option>
        <option value='dependents'>Dependent features</option>
        <option value='modified'>Modified in simulation</option>
        <option value='blocked'>Currently blocked</option>
      </select>
      <ul className='list-unstyled mb-0 dependency-explorer-palette-list'>
        {visible.map((feature) => {
          const sim = simulatedById.get(feature.id)
          const liveLabel =
            feature.configured_enabled === null
              ? 'Unknown'
              : feature.configured_enabled
                ? 'ON'
                : 'OFF'
          const simulatedOn = sim?.configured_enabled === true
          const modified = feature.id in overrides
          return (
            <li key={feature.id} className='dependency-explorer-sim-row'>
              <button
                type='button'
                className='dependency-explorer-sim-row-name'
                onClick={() => onSelect(feature.id)}
              >
                <span
                  className='rounded-circle d-inline-block'
                  style={{
                    backgroundColor: statusColour[sim?.effective_status ?? 'unknown'],
                    height: 8,
                    width: 8,
                  }}
                  aria-hidden
                />
                <span className='text-truncate'>{feature.name}</span>
              </button>
              <div className='dependency-explorer-sim-row-meta'>
                <span className='text-muted'>
                  Live {liveLabel} · Sim{' '}
                  {statusLabel(sim?.effective_status ?? 'unknown')}
                </span>
                {modified && (
                  <button
                    type='button'
                    className='dependency-explorer-sim-reset-one'
                    onClick={() => onResetFeature(feature.id)}
                  >
                    Reset
                  </button>
                )}
              </div>
              <Switch
                checked={simulatedOn}
                disabled={feature.configured_enabled === null}
                onChange={() => onToggleConfigured(feature.id, !simulatedOn)}
                aria-label={`Simulate ${feature.name} ${simulatedOn ? 'on' : 'off'}`}
              />
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

export default SimulationPalette