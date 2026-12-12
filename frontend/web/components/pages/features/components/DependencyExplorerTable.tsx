import { FC, MouseEvent, useMemo, useState } from 'react'
import cn from 'classnames'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import Button from 'components/base/forms/Button'
import DropdownMenu, { DropdownMenuItem } from 'components/base/DropdownMenu'
import Icon from 'components/icons/Icon'
import Switch from 'components/Switch'
import {
  ExplorerTableRow,
  ExplorerTableSortKey,
  explorerTableRoleLabel,
  sortExplorerTableRows,
} from './dependencyExplorerUtils'
import { EdgeChangeStatus, EdgeKey, edgeKey } from './dependencyDraft'
import DependencyExplorerEffectiveStatus from './DependencyExplorerEffectiveStatus'
import AddPrerequisiteControl from './AddPrerequisiteControl'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import type { ConnectCheck } from './dependencyDraft'
import './DependencyExplorerTable.scss'

const PAGE_SIZE = 40

type DependencyExplorerTableProps = {
  rows: ExplorerTableRow[]
  totalEnvironmentFeatures: number
  relationshipCount: number
  onSelectFeature: (featureId: number) => void
  onViewInGraph: (featureId: number) => void
  onOpenFeature: (featureId: number) => void
  onExploreImpact?: (featureId: number) => void
  edgeStatus?: (key: EdgeKey) => EdgeChangeStatus
  onRemoveEdge?: (key: EdgeKey) => void
  onRestoreEdge?: (key: EdgeKey) => void
  isEditing?: boolean
  draftFeatures?: FeatureEnvironmentDependencyState[]
  canConnect?: (featureId: number, prerequisiteId: number) => ConnectCheck
  onAddPrerequisite?: (featureId: number, prerequisiteId: number) => void
}

const SortableHeader: FC<{
  label: string
  sortKey: ExplorerTableSortKey
  activeKey: ExplorerTableSortKey
  direction: 'asc' | 'desc'
  onSort: (key: ExplorerTableSortKey) => void
  className?: string
}> = ({ activeKey, className, direction, label, onSort, sortKey }) => (
  <TableColumnHeader
    className={className}
    aria-sort={
      activeKey === sortKey
        ? direction === 'asc'
          ? 'ascending'
          : 'descending'
        : 'none'
    }
  >
    <button
      type='button'
      className={cn('dependency-explorer-table-sort', {
        'dependency-explorer-table-sort--active': activeKey === sortKey,
      })}
      onClick={() => onSort(sortKey)}
    >
      {label}
      <Icon
        name={
          activeKey === sortKey && direction === 'desc'
            ? 'chevron-down'
            : 'chevron-up'
        }
        width={14}
        height={14}
        fill='currentColor'
        aria-hidden
      />
    </button>
  </TableColumnHeader>
)

const DependencyExplorerTable: FC<DependencyExplorerTableProps> = ({
  canConnect,
  draftFeatures,
  edgeStatus,
  isEditing,
  onAddPrerequisite,
  onExploreImpact,
  onOpenFeature,
  onRemoveEdge,
  onRestoreEdge,
  onSelectFeature,
  onViewInGraph,
  relationshipCount,
  rows,
  totalEnvironmentFeatures,
}) => {
  const [sortKey, setSortKey] = useState<ExplorerTableSortKey>('name')
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)
  const [expandedDependents, setExpandedDependents] = useState<Set<number>>(
    () => new Set(),
  )
  const [addPrerequisiteFor, setAddPrerequisiteFor] = useState<number | null>(
    null,
  )

  const sorted = useMemo(
    () => sortExplorerTableRows(rows, sortKey, sortDirection),
    [rows, sortKey, sortDirection],
  )

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE))
  const safePage = Math.min(page, pageCount - 1)
  const pageRows = sorted.slice(
    safePage * PAGE_SIZE,
    safePage * PAGE_SIZE + PAGE_SIZE,
  )

  const onSort = (key: ExplorerTableSortKey) => {
    setPage(0)
    if (sortKey === key) {
      setSortDirection((d) => (d === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortKey(key)
      setSortDirection('asc')
    }
  }

  const toggleDependents = (featureId: number) => {
    setExpandedDependents((current) => {
      const next = new Set(current)
      if (next.has(featureId)) next.delete(featureId)
      else next.add(featureId)
      return next
    })
  }

  return (
    <div className='dependency-explorer-table-wrap'>
      <div className='dependency-explorer-table-meta'>
        <h6>Dependencies</h6>
        <span className='dependency-explorer-table-meta-count'>
          {rows.length} connected{' '}
          {rows.length === 1 ? 'feature' : 'features'} · {relationshipCount}{' '}
          {relationshipCount === 1 ? 'relationship' : 'relationships'}
        </span>
      </div>
      <div className='dependency-explorer-table-scroll'>
        <Table
          variant='ghost'
          layout='auto'
          highlightRowOnHover
          className='dependency-explorer-table'
        >
          <TableHeader>
            <TableRow>
              <SortableHeader
                label='Feature'
                sortKey='name'
                activeKey={sortKey}
                direction={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label='Prerequisites'
                sortKey='prerequisites'
                activeKey={sortKey}
                direction={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label='Configured'
                sortKey='configured'
                activeKey={sortKey}
                direction={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label='Effective'
                sortKey='effective'
                activeKey={sortKey}
                direction={sortDirection}
                onSort={onSort}
              />
              <SortableHeader
                label='Dependents'
                sortKey='dependents'
                activeKey={sortKey}
                direction={sortDirection}
                onSort={onSort}
              />
              <TableColumnHeader
                className='ds-table__actions text-end'
                aria-label='Actions'
              />
            </TableRow>
          </TableHeader>
          <TableBody>
            {pageRows.map((row) => {
              const expanded = expandedDependents.has(row.id)
              const showAdd =
                isEditing &&
                addPrerequisiteFor === row.id &&
                canConnect &&
                onAddPrerequisite &&
                draftFeatures
              return (
                <TableRow key={row.id}>
                  <TableCell className='font-weight-medium'>
                    <Button
                      theme='text'
                      className='justify-content-start text-start'
                      onClick={() => onSelectFeature(row.id)}
                    >
                      {row.name}
                    </Button>
                    <div className='dependency-explorer-table-role'>
                      {explorerTableRoleLabel(row.role)}
                    </div>
                  </TableCell>
                  <TableCell>
                    {row.prerequisites.length ? (
                      <>
                        <ul className='list-unstyled mb-0 dependency-explorer-table-prereq-list'>
                          {row.prerequisites.map((prerequisite) => {
                            const key = edgeKey(row.id, prerequisite.id)
                            const status = edgeStatus?.(key) ?? 'live'
                            return (
                              <li
                                key={prerequisite.id}
                                className='dependency-explorer-table-prereq-row'
                              >
                                <span
                                  className={cn(
                                    'dependency-explorer-table-prereq-satisfied',
                                    {
                                      'dependency-explorer-table-prereq-satisfied--no':
                                        !prerequisite.satisfied,
                                    },
                                  )}
                                  aria-hidden
                                >
                                  <Icon
                                    name={
                                      prerequisite.satisfied
                                        ? 'checkmark-circle'
                                        : 'minus-circle'
                                    }
                                    width={14}
                                    height={14}
                                    fill='currentColor'
                                  />
                                </span>
                                <Button
                                  theme='text'
                                  size='xSmall'
                                  className={cn({
                                    'text-decoration-line-through text-muted':
                                      status === 'removed',
                                  })}
                                  onClick={() =>
                                    onSelectFeature(prerequisite.id)
                                  }
                                >
                                  {prerequisite.name}
                                </Button>
                                {status !== 'live' && (
                                  <span className='badge badge-light text-dark'>
                                    {status === 'added' ? 'Adding' : 'Removing'}
                                  </span>
                                )}
                                {status === 'removed' && onRestoreEdge && (
                                  <Button
                                    theme='text'
                                    size='xSmall'
                                    onClick={() => onRestoreEdge(key)}
                                  >
                                    Undo
                                  </Button>
                                )}
                                {status !== 'removed' && onRemoveEdge && (
                                  <Button
                                    theme='text'
                                    size='xSmall'
                                    onClick={() => onRemoveEdge(key)}
                                  >
                                    Remove
                                  </Button>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                        {!!row.totalPrereqs && (
                          <div className='dependency-explorer-table-satisfied-summary'>
                            {row.satisfied}/{row.totalPrereqs} satisfied
                          </div>
                        )}
                      </>
                    ) : (
                      '—'
                    )}
                    {isEditing && canConnect && onAddPrerequisite && (
                      <Button
                        theme='text'
                        size='xSmall'
                        className='mt-1'
                        onClick={() =>
                          setAddPrerequisiteFor((current) =>
                            current === row.id ? null : row.id,
                          )
                        }
                      >
                        {addPrerequisiteFor === row.id
                          ? 'Cancel add'
                          : 'Add prerequisite'}
                      </Button>
                    )}
                    {showAdd && (
                      <AddPrerequisiteControl
                        featureId={row.id}
                        featureName={row.name}
                        features={draftFeatures}
                        canConnect={canConnect}
                        onAdd={(prerequisiteId) => {
                          onAddPrerequisite(row.id, prerequisiteId)
                          setAddPrerequisiteFor(null)
                        }}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {row.configured === null ? (
                      <span className='text-muted'>Unknown</span>
                    ) : (
                      <Switch checked={row.configured === true} readOnly />
                    )}
                  </TableCell>
                  <TableCell>
                    <DependencyExplorerEffectiveStatus status={row.effective} />
                  </TableCell>
                  <TableCell>
                    {row.graphDependentCount ? (
                      <>
                        <button
                          type='button'
                          className='dependency-explorer-table-dependents-toggle'
                          onClick={() => toggleDependents(row.id)}
                          aria-expanded={expanded}
                        >
                          {row.graphDependentCount}
                        </button>
                        {expanded && (
                          <ul className='dependency-explorer-table-dependents-expanded'>
                            {row.dependents.map((dependent) => (
                              <li key={dependent.id}>
                                <button
                                  type='button'
                                  className='dependency-explorer-table-dependents-toggle d-block text-start'
                                  onClick={() => onSelectFeature(dependent.id)}
                                >
                                  {dependent.name}
                                </button>
                                <DependencyExplorerEffectiveStatus
                                  status={dependent.effective}
                                  className='ms-1'
                                />
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    ) : (
                      '0'
                    )}
                  </TableCell>
                  <TableCell className='ds-table__actions text-end'>
                    <DropdownMenu aria-label={`Actions for ${row.name}`}>
                      <DropdownMenuItem
                        onSelect={() => {
                          onViewInGraph(row.id)
                        }}
                      >
                        View in graph
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={() => {
                          onOpenFeature(row.id)
                        }}
                      >
                        Open feature
                      </DropdownMenuItem>
                      {row.graphDependentCount > 0 &&
                        row.configured === true &&
                        onExploreImpact && (
                          <DropdownMenuItem
                            onSelect={() => {
                              onExploreImpact(row.id)
                            }}
                          >
                            Explore impact
                          </DropdownMenuItem>
                        )}
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
      <p className='dependency-explorer-table-footer'>
        Showing {pageRows.length} of {rows.length} connected ·{' '}
        {totalEnvironmentFeatures}{' '}
        {totalEnvironmentFeatures === 1 ? 'feature' : 'features'} ·
        Environment-level evaluation
      </p>
      {sorted.length > PAGE_SIZE && (
        <div className='dependency-explorer-table-pagination'>
          <span>
            Page {safePage + 1} of {pageCount}
          </span>
          <div className='d-flex gap-2'>
            <Button
              theme='outline'
              size='small'
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
            >
              Previous
            </Button>
            <Button
              theme='outline'
              size='small'
              disabled={safePage >= pageCount - 1}
              onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

export default DependencyExplorerTable