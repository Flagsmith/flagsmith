import { FC } from 'react'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import Button from 'components/base/forms/Button'
import {
  ExplorerTableRow,
  configuredLabel,
  statusBadgeClass,
  statusLabel,
} from './dependencyExplorerUtils'
import { EdgeChangeStatus, EdgeKey, edgeKey } from './dependencyDraft'

type DependencyExplorerTableProps = {
  rows: ExplorerTableRow[]
  onSelectFeature: (featureId: number) => void
  // While editing, how each relationship differs from the live graph.
  edgeStatus?: (key: EdgeKey) => EdgeChangeStatus
  onRemoveEdge?: (key: EdgeKey) => void
  onRestoreEdge?: (key: EdgeKey) => void
}

// One row per feature, its prerequisites grouped in a cell. While editing,
// each prerequisite can be removed or restored without the graph.
const DependencyExplorerTable: FC<DependencyExplorerTableProps> = ({
  edgeStatus,
  onRemoveEdge,
  onRestoreEdge,
  onSelectFeature,
  rows,
}) => (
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
      {rows.map((row) => (
        <TableRow key={row.id}>
          <TableCell>
            <Button theme='text' onClick={() => onSelectFeature(row.id)}>
              {row.name}
            </Button>
          </TableCell>
          <TableCell>
            {row.prerequisites.length ? (
              <ul className='list-unstyled mb-0'>
                {row.prerequisites.map((prerequisite) => {
                  const key = edgeKey(row.id, prerequisite.id)
                  const status = edgeStatus?.(key) ?? 'live'
                  return (
                    <li
                      key={prerequisite.id}
                      className='d-flex align-items-center gap-1'
                    >
                      <span
                        className={
                          status === 'removed'
                            ? 'text-decoration-line-through text-muted'
                            : ''
                        }
                      >
                        {prerequisite.name}
                      </span>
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
                          aria-label={`Keep ${row.name} requiring ${prerequisite.name}`}
                        >
                          Undo
                        </Button>
                      )}
                      {status !== 'removed' && onRemoveEdge && (
                        <Button
                          theme='text'
                          size='xSmall'
                          onClick={() => onRemoveEdge(key)}
                          aria-label={`Remove ${prerequisite.name} as a prerequisite of ${row.name}`}
                        >
                          Remove
                        </Button>
                      )}
                    </li>
                  )
                })}
              </ul>
            ) : (
              '—'
            )}
            {!!row.totalPrereqs && (
              <div className='text-muted small'>
                {row.satisfied}/{row.totalPrereqs} satisfied
              </div>
            )}
          </TableCell>
          <TableCell>{configuredLabel(row.configured)}</TableCell>
          <TableCell>
            <span className={`badge ${statusBadgeClass(row.effective)}`}>
              {statusLabel(row.effective)}
            </span>
          </TableCell>
          <TableCell>{row.dependentCount}</TableCell>
        </TableRow>
      ))}
    </TableBody>
  </Table>
)

export default DependencyExplorerTable
