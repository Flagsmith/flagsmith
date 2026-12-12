import { FC, useMemo, useState } from 'react'
import cn from 'classnames'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import {
  buildSimulationTableRows,
  simulationCategoryLabel,
  type SimulationImpactAnalysis,
} from './dependencySimulation'
import type { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { configuredLabel, statusLabel } from './dependencyExplorerUtils'
import { edgeKeysOf } from './dependencyDraft'
import type { LayoutEdge } from './environmentDependencyLayout'
import DependencyExplorerEffectiveStatus from './DependencyExplorerEffectiveStatus'
import './DependencyExplorerTable.scss'

const PAGE_SIZE = 40

type SimulationTableFilter =
  | 'all'
  | 'newly_blocked'
  | 'newly_unblocked'
  | 'modified'
  | 'effective_change'

type SimulationDependencyTableProps = {
  liveFeatures: FeatureEnvironmentDependencyState[]
  edges: LayoutEdge[]
  impact: SimulationImpactAnalysis
  onSelectFeature: (featureId: number) => void
  onViewInGraph: (featureId: number) => void
}

const SimulationDependencyTable: FC<SimulationDependencyTableProps> = ({
  edges,
  impact,
  liveFeatures,
  onSelectFeature,
  onViewInGraph,
}) => {
  const [filter, setFilter] = useState<SimulationTableFilter>('all')
  const [page, setPage] = useState(0)
  const edgeKeys = useMemo(() => edgeKeysOf(edges), [edges])

  const rows = useMemo(
    () => buildSimulationTableRows(liveFeatures, edgeKeys, impact),
    [edgeKeys, impact, liveFeatures],
  )

  const filtered = useMemo(() => {
    if (filter === 'newly_blocked') {
      return rows.filter((row) => row.category === 'newly_blocked')
    }
    if (filter === 'newly_unblocked') {
      return rows.filter((row) => row.category === 'newly_unblocked')
    }
    if (filter === 'modified') {
      return rows.filter(
        (row) => row.liveConfigured !== row.simulatedConfigured,
      )
    }
    if (filter === 'effective_change') {
      return rows.filter(
        (row) => row.liveEffective !== row.simulatedEffective,
      )
    }
    return rows
  }, [filter, impact.overrides, rows])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = filtered.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  )

  return (
    <div className='dependency-explorer-table-wrap'>
      <div className='dependency-explorer-table-meta dependency-explorer-table-meta--sim'>
        <h6>Simulation results</h6>
        <span className='dependency-explorer-table-meta-count'>
          {filtered.length} of {liveFeatures.length} features
        </span>
        <select
          className='form-select form-select-sm dependency-explorer-table-filter'
          value={filter}
          onChange={(e) => {
            setPage(0)
            setFilter(e.target.value as SimulationTableFilter)
          }}
          aria-label='Filter simulation table'
        >
          <option value='all'>All results</option>
          <option value='modified'>Modified flags</option>
          <option value='newly_blocked'>Newly blocked</option>
          <option value='newly_unblocked'>Newly unblocked</option>
          <option value='effective_change'>Effective changes</option>
        </select>
      </div>
      <div className='dependency-explorer-table-scroll'>
        <Table
          variant='ghost'
          layout='auto'
          highlightRowOnHover
          className='dependency-explorer-table dependency-explorer-table--simulation'
        >
          <TableHeader>
            <TableRow>
              <TableColumnHeader>Feature</TableColumnHeader>
              <TableColumnHeader>Live</TableColumnHeader>
              <TableColumnHeader>Simulated</TableColumnHeader>
              <TableColumnHeader>Impact</TableColumnHeader>
              <TableColumnHeader>Prerequisites</TableColumnHeader>
              <TableColumnHeader className='ds-table__actions text-end'>
                Actions
              </TableColumnHeader>
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((row) => (
              <TableRow
                key={row.id}
                className={cn({
                  'dependency-explorer-table-row--sim-blocked':
                    row.category === 'newly_blocked',
                  'dependency-explorer-table-row--sim-unblocked':
                    row.category === 'newly_unblocked',
                })}
              >
                <TableCell className='font-weight-medium'>
                  <Button
                    theme='text'
                    className='justify-content-start text-start'
                    onClick={() => onSelectFeature(row.id)}
                  >
                    {row.name}
                  </Button>
                </TableCell>
                <TableCell>
                  <ConfiguredEffectiveCell row={row} live />
                </TableCell>
                <TableCell>
                  <ConfiguredEffectiveCell row={row} live={false} />
                </TableCell>
                <TableCell>
                  <span className='dependency-explorer-table-impact'>
                    {simulationCategoryLabel(row.category)}
                  </span>
                  {row.liveEffective !== row.simulatedEffective && (
                    <div className='text-muted small'>
                      {statusLabel(row.liveEffective)} →{' '}
                      {statusLabel(row.simulatedEffective)}
                    </div>
                  )}
                </TableCell>
                <TableCell>{row.prereqSatisfied}</TableCell>
                <TableCell className='text-end'>
                  <Button
                    theme='text'
                    size='xSmall'
                    onClick={() => onViewInGraph(row.id)}
                  >
                    View in graph
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {pageCount > 1 && (
        <div className='dependency-explorer-table-pagination'>
          <Button
            theme='outline'
            size='xSmall'
            disabled={safePage === 0}
            aria-label='Previous page'
            onClick={() => setPage((p) => p - 1)}
          >
            <Icon name='chevron-left' width={14} height={14} fill='currentColor' />
          </Button>
          <span>
            Page {safePage + 1} of {pageCount}
          </span>
          <Button
            theme='outline'
            size='xSmall'
            disabled={safePage >= pageCount - 1}
            aria-label='Next page'
            onClick={() => setPage((p) => p + 1)}
          >
            <Icon name='chevron-right' width={14} height={14} fill='currentColor' />
          </Button>
        </div>
      )}
    </div>
  )
}

const ConfiguredEffectiveCell: FC<{
  row: ReturnType<typeof buildSimulationTableRows>[number]
  live: boolean
}> = ({ live, row }) => (
  <div className='dependency-explorer-table-state-stack'>
    <div className='text-muted small'>
      {configuredLabel(
        live ? row.liveConfigured : row.simulatedConfigured,
      )}
    </div>
    <DependencyExplorerEffectiveStatus
      status={live ? row.liveEffective : row.simulatedEffective}
    />
  </div>
)

export default SimulationDependencyTable