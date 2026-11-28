import { FC, useMemo, useState } from 'react'
import ModalDefault from 'components/modals/base/ModalDefault'
import {
  useGetEnvironmentDependencyGraphQuery,
  useGetFeatureDependencyImpactQuery,
} from 'common/services/useFeatureDependency'
import Input from 'components/base/forms/Input'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import ErrorMessage from 'components/ErrorMessage'
import Button from 'components/base/forms/Button'
import Banner from 'components/base/Banner'
import Icon from 'components/icons/Icon'
import {
  dependencyExplorerEmptyMessage,
} from './environmentDependencyGraph'
import { segmentExplorerCopy } from './environmentDependencyLayout'
import EnvironmentDependencyGraphSvg from './EnvironmentDependencyGraphSvg'
import {
  DependencyExplorerFilter,
  featureStateMap,
  filterDependencyEdgesAdvanced,
  prerequisitesSatisfied,
  statusBadgeClass,
  statusLabel,
} from './dependencyExplorerUtils'

type ExplorerView = 'graph' | 'table'

type EnvironmentDependencyExplorerModalProps = {
  environmentId: string
  environmentName: string
  isOpen: boolean
  toggle: () => void
  onSelectFeature: (featureId: number) => void
  onOpenFeatureEditor: (featureId: number) => void
}

const FILTER_OPTIONS: { value: DependencyExplorerFilter; label: string }[] = [
  { value: 'all', label: 'All connected' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'enabled', label: 'Enabled' },
  { value: 'disabled', label: 'Disabled' },
  { value: 'prerequisites', label: 'Prerequisites' },
  { value: 'dependents', label: 'Dependents' },
]

const EnvironmentDependencyExplorerModal: FC<
  EnvironmentDependencyExplorerModalProps
> = ({
  environmentId,
  environmentName,
  isOpen,
  onOpenFeatureEditor,
  onSelectFeature,
  toggle,
}) => {
  const [filterText, setFilterText] = useState('')
  const [stateFilter, setStateFilter] = useState<DependencyExplorerFilter>('all')
  const [view, setView] = useState<ExplorerView>('graph')
  const [selectedFeatureId, setSelectedFeatureId] = useState<number | null>(null)
  const [exploreDisable, setExploreDisable] = useState(false)

  const { data, isError, isLoading } = useGetEnvironmentDependencyGraphQuery(
    { environmentId },
    { skip: !isOpen },
  )

  const states = useMemo(() => featureStateMap(data?.features), [data?.features])
  const graph = data ?? { edges: [], limitations: [], features: [], summary: undefined }

  const rows = useMemo(
    () =>
      filterDependencyEdgesAdvanced(
        graph.edges,
        stateFilter,
        graph,
        filterText,
        states,
      ),
    [graph, stateFilter, filterText, states],
  )

  const emptyMessage = dependencyExplorerEmptyMessage(
    graph.edges.length,
    rows.length,
  )

  const selectedState =
    selectedFeatureId !== null ? states.get(selectedFeatureId) : undefined

  const { data: impactData } = useGetFeatureDependencyImpactQuery(
    { environmentId, featureId: selectedFeatureId ?? 0 },
    {
      skip:
        !isOpen ||
        selectedFeatureId === null ||
        !selectedState?.dependent_count,
    },
  )

  const summary = graph.summary

  const handleNodeSelect = (featureId: number) => {
    setSelectedFeatureId(featureId)
    setExploreDisable(false)
  }

  const clearSelection = () => {
    setSelectedFeatureId(null)
    setExploreDisable(false)
  }

  const resolvedEnvName =
    graph.environment?.name || environmentName || 'Unknown environment'

  return (
    <ModalDefault
      title={
        <div>
          <div className='d-flex align-items-center gap-2'>
            <Icon name='layers' width={22} height={22} />
            <span>Dependency explorer</span>
          </div>
          <p className='text-muted fw-normal small mb-0 mt-2'>
            Understand how feature flags depend on each other. Viewing
            dependencies does not change any flag values.
          </p>
        </div>
      }
      isOpen={isOpen}
      toggle={toggle}
      onDismiss={toggle}
      className='modal-lg side-modal dependency-explorer-modal'
    >
      <div className='px-1'>
        <div className='d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3 pb-3 border-bottom'>
          <div>
            <span className='text-muted small'>Environment</span>
            <div className='d-flex align-items-center gap-2 mt-1'>
              <span className='badge badge-primary'>{resolvedEnvName}</span>
              <span className='badge badge-secondary'>Read-only</span>
            </div>
          </div>
        </div>

        {summary && (
          <div className='row g-2 mb-4'>
            {[
              { label: 'Features', value: summary.total_features },
              { label: 'Connected', value: summary.connected_features },
              { label: 'Relationships', value: summary.relationship_count },
              { label: 'Blocked', value: summary.blocked_features },
            ].map((card) => (
              <div key={card.label} className='col-6 col-md-3'>
                <div className='border rounded-lg p-3 h-100 bg-light'>
                  <div className='text-muted small'>{card.label}</div>
                  <div className='h4 mb-0'>{card.value}</div>
                </div>
              </div>
            ))}
          </div>
        )}
        {summary?.hub_feature_name ? (
          <p className='text-muted small mb-3'>
            <strong>{summary.hub_feature_name}</strong> has the most direct
            dependents ({summary.hub_dependent_count}).
          </p>
        ) : null}

        <div className='d-flex flex-wrap align-items-center gap-2 mb-3'>
          <div className='flex-grow-1' style={{ minWidth: 200 }}>
            <Input
              value={filterText}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                setFilterText(e.target.value)
              }
              placeholder='Search features…'
              aria-label='Search features in dependency explorer'
            />
          </div>
          <select
            className='form-select form-select-sm'
            style={{ width: 'auto', minWidth: 160 }}
            value={stateFilter}
            onChange={(e) =>
              setStateFilter(e.target.value as DependencyExplorerFilter)
            }
            aria-label='Filter by feature state'
          >
            {FILTER_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {(filterText || stateFilter !== 'all') && (
            <Button
              theme='text'
              size='small'
              onClick={() => {
                setFilterText('')
                setStateFilter('all')
              }}
            >
              Reset
            </Button>
          )}
          <div className='btn-group ms-md-auto' role='group' aria-label='Explorer view'>
            <Button
              type='button'
              theme={view === 'graph' ? 'primary' : 'outline'}
              size='small'
              onClick={() => setView('graph')}
            >
              Graph view
            </Button>
            <Button
              type='button'
              theme={view === 'table' ? 'primary' : 'outline'}
              size='small'
              onClick={() => setView('table')}
            >
              Table view
            </Button>
          </div>
        </div>

        {isLoading && (
          <div className='text-muted py-5 text-center' aria-live='polite'>
            Loading dependency graph…
          </div>
        )}
        {isError && (
          <ErrorMessage error='Could not load the dependency graph for this environment.' />
        )}
        {!isLoading && !isError && (
          <>
            {!rows.length ? (
              <div className='text-muted py-4 text-center'>{emptyMessage}</div>
            ) : view === 'graph' ? (
              <EnvironmentDependencyGraphSvg
                edges={rows}
                features={graph.features}
                selectedFeatureId={selectedFeatureId}
                onSelectFeature={handleNodeSelect}
              />
            ) : (
              <Table variant='ghost' layout='fixed' highlightRowOnHover>
                <TableHeader>
                  <TableRow>
                    <TableColumnHeader>Feature</TableColumnHeader>
                    <TableColumnHeader>Prerequisites</TableColumnHeader>
                    <TableColumnHeader>Configured</TableColumnHeader>
                    <TableColumnHeader>Effective</TableColumnHeader>
                    <TableColumnHeader>Dependents</TableColumnHeader>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((edge) => {
                    const depState = states.get(edge.feature.id)
                    const prereqState = states.get(edge.prerequisite.id)
                    const sat = prerequisitesSatisfied(
                      edge.feature.id,
                      rows,
                      states,
                    )
                    return (
                      <TableRow
                        key={`${edge.feature.id}-${edge.prerequisite.id}-${edge.segment.id}`}
                      >
                        <TableCell>
                          <Button
                            theme='text'
                            onClick={() => handleNodeSelect(edge.feature.id)}
                          >
                            {edge.feature.name}
                          </Button>
                        </TableCell>
                        <TableCell>
                          <Button
                            theme='text'
                            onClick={() => handleNodeSelect(edge.prerequisite.id)}
                          >
                            {edge.prerequisite.name}
                          </Button>
                          <div className='text-muted small'>
                            {sat.total
                              ? `${sat.satisfied}/${sat.total} satisfied`
                              : '—'}
                          </div>
                        </TableCell>
                        <TableCell>
                          {depState?.configured_enabled ? 'On' : 'Off'}
                        </TableCell>
                        <TableCell>
                          <span
                            className={`badge ${statusBadgeClass(
                              depState?.effective_status ?? 'unknown',
                            )}`}
                          >
                            {statusLabel(depState?.effective_status ?? 'unknown')}
                          </span>
                        </TableCell>
                        <TableCell>{depState?.dependent_count ?? 0}</TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            )}

            {selectedState && (
              <div className='border rounded-lg p-4 mt-4 bg-light'>
                <div className='d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3'>
                  <div>
                    <h5 className='mb-1'>{selectedState.name}</h5>
                    <span
                      className={`badge ${statusBadgeClass(
                        selectedState.effective_status,
                      )}`}
                    >
                      {statusLabel(selectedState.effective_status)}
                    </span>
                    <p className='text-muted small mb-0 mt-2'>
                      Configured:{' '}
                      {selectedState.configured_enabled ? 'enabled' : 'disabled'}
                      {' · '}
                      {selectedState.prerequisite_count} prerequisites ·{' '}
                      {selectedState.dependent_count} direct dependents
                    </p>
                    {selectedState.effective_status === 'blocked' && (
                      <p className='small text-warning mb-0 mt-2'>
                        This flag is enabled but at least one prerequisite is
                        off in this environment.
                      </p>
                    )}
                  </div>
                  <div className='d-flex gap-2'>
                    <Button theme='outline' size='small' onClick={clearSelection}>
                      Clear selection
                    </Button>
                    <Button
                      theme='primary'
                      size='small'
                      onClick={() => onOpenFeatureEditor(selectedState.id)}
                    >
                      Open feature
                    </Button>
                  </div>
                </div>

                {selectedState.dependent_count > 0 && (
                  <Button
                    theme={exploreDisable ? 'primary' : 'outline'}
                    size='small'
                    className='mb-3'
                    onClick={() => setExploreDisable((v) => !v)}
                  >
                    {exploreDisable
                      ? 'Showing structural impact'
                      : `Explore impact of disabling`}
                  </Button>
                )}
                {exploreDisable && impactData && (
                  <Banner type='warning' className='mb-3'>
                    Structural reachability only — no live values change. Dependent
                    flags may not evaluate as on when this prerequisite is off.
                  </Banner>
                )}
                {exploreDisable &&
                  impactData?.direct_dependents?.map((edge) => (
                    <div
                      key={edge.feature.id}
                      className='d-flex justify-content-between py-1 border-bottom'
                    >
                      <Button
                        theme='text'
                        size='small'
                        onClick={() => handleNodeSelect(edge.feature.id)}
                      >
                        {edge.feature.name}
                      </Button>
                      <span className='text-muted small'>
                        {statusLabel(
                          states.get(edge.feature.id)?.effective_status ??
                            'unknown',
                        )}
                      </span>
                    </div>
                  ))}
              </div>
            )}

            {graph.limitations?.includes('identity_overrides_not_evaluated') && (
              <p className='text-muted small mt-3 mb-0'>
                Identity and segment overrides are not evaluated in this view —
                states reflect environment-level configuration only.
              </p>
            )}
          </>
        )}
      </div>
    </ModalDefault>
  )
}

export default EnvironmentDependencyExplorerModal