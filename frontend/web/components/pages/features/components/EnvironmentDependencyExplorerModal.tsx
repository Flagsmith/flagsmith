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
import { dependencyExplorerEmptyMessage } from './environmentDependencyGraph'
import EnvironmentDependencyGraphSvg from './EnvironmentDependencyGraphSvg'
import {
  DependencyExplorerFilter,
  buildExplorerTableRows,
  configuredLabel,
  countNoun,
  featureStateMap,
  filterDependencyEdgesAdvanced,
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
  toggle,
}) => {
  const [filterText, setFilterText] = useState('')
  const [stateFilter, setStateFilter] =
    useState<DependencyExplorerFilter>('all')
  const [view, setView] = useState<ExplorerView>('graph')
  const [selectedFeatureId, setSelectedFeatureId] = useState<number | null>(
    null,
  )
  const [exploreDisable, setExploreDisable] = useState(false)

  const { data, isError, isLoading } = useGetEnvironmentDependencyGraphQuery(
    { environmentId },
    { skip: !isOpen },
  )

  const states = useMemo(() => featureStateMap(data?.features), [data?.features])
  const graph = data ?? {
    edges: [],
    limitations: [],
    features: [],
    summary: undefined,
  }

  const filteredEdges = useMemo(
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

  const tableRows = useMemo(
    () => buildExplorerTableRows(filteredEdges, states),
    [filteredEdges, states],
  )

  const emptyMessage = dependencyExplorerEmptyMessage(
    graph.edges.length,
    filteredEdges.length,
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
      title='Dependency explorer'
      isOpen={isOpen}
      toggle={toggle}
      onDismiss={toggle}
      className='side-modal dependency-explorer-modal'
    >
      <p className='text-muted mb-3'>
        Understand how feature flags depend on each other. Inspecting
        dependencies does not change any flag values.
      </p>
      <div className='d-flex flex-wrap align-items-center gap-2 mb-3'>
        <span className='text-muted small'>Environment</span>
        <span className='chip'>{resolvedEnvName}</span>
        <span className='chip'>Read-only</span>
      </div>

      {summary && (
        <div className='row g-2 mb-3'>
          {[
            { label: 'Features', value: summary.total_features },
            { label: 'Connected', value: summary.connected_features },
            { label: 'Relationships', value: summary.relationship_count },
            { label: 'Blocked', value: summary.blocked_features },
          ].map((card) => (
            <div key={card.label} className='col-6 col-md-3'>
              <div className='border rounded p-3 h-100'>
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

      <div className='dependency-explorer-toolbar d-flex flex-wrap align-items-center gap-2 mb-3'>
        <div className='flex-grow-1' style={{ minWidth: 180 }}>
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
          className='form-select'
          style={{ width: 180, height: 44 }}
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
        <div
          className='btn-group'
          role='group'
          aria-label='Explorer view'
        >
          <Button
            type='button'
            theme={view === 'graph' ? 'primary' : 'outline'}
            size='small'
            onClick={() => setView('graph')}
          >
            Graph
          </Button>
          <Button
            type='button'
            theme={view === 'table' ? 'primary' : 'outline'}
            size='small'
            onClick={() => setView('table')}
          >
            Table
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
          {!filteredEdges.length ? (
            <div className='text-muted py-4 text-center'>{emptyMessage}</div>
          ) : view === 'graph' ? (
            <EnvironmentDependencyGraphSvg
              edges={filteredEdges}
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
                {tableRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Button
                        theme='text'
                        onClick={() => handleNodeSelect(row.id)}
                      >
                        {row.name}
                      </Button>
                    </TableCell>
                    <TableCell>
                      {row.prerequisiteNames.length
                        ? row.prerequisiteNames.join(', ')
                        : '—'}
                      <div className='text-muted small'>
                        {row.totalPrereqs
                          ? `${row.satisfied}/${row.totalPrereqs} satisfied`
                          : ''}
                      </div>
                    </TableCell>
                    <TableCell>{configuredLabel(row.configured)}</TableCell>
                    <TableCell>
                      <span
                        className={`badge ${statusBadgeClass(row.effective)}`}
                      >
                        {statusLabel(row.effective)}
                      </span>
                    </TableCell>
                    <TableCell>{row.dependentCount}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}

          {selectedState && (
            <div className='border rounded p-3 mt-3'>
              <div className='d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2'>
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
                    Configured: {configuredLabel(selectedState.configured_enabled)}
                    {' · '}
                    {countNoun(
                      selectedState.prerequisite_count,
                      'prerequisite',
                      'prerequisites',
                    )}
                    {' · '}
                    {countNoun(
                      selectedState.dependent_count,
                      'direct dependent',
                      'direct dependents',
                    )}
                  </p>
                  {selectedState.effective_status === 'blocked' && (
                    <p className='small text-warning mb-0 mt-2'>
                      This flag is enabled but at least one prerequisite is off
                      in this environment.
                    </p>
                  )}
                </div>
                <div className='d-flex gap-2'>
                  <Button
                    theme='outline'
                    size='small'
                    onClick={clearSelection}
                  >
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
                    : 'Explore impact of disabling'}
                </Button>
              )}
              {exploreDisable && impactData && (
                <Banner type='warning' className='mb-3'>
                  Structural reachability only — no live values change.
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
    </ModalDefault>
  )
}

export default EnvironmentDependencyExplorerModal