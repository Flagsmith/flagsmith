import { FC, useMemo, useState } from 'react'
import ModalDefault from 'components/modals/base/ModalDefault'
import { useGetEnvironmentDependencyGraphQuery } from 'common/services/useFeatureDependency'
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
import Tooltip from 'components/Tooltip'
import {
  dependencyExplorerEmptyMessage,
  filterDependencyEdges,
} from './environmentDependencyGraph'
import { segmentExplorerCopy } from './environmentDependencyLayout'
import EnvironmentDependencyGraphSvg from './EnvironmentDependencyGraphSvg'

type ExplorerView = 'graph' | 'table'

type EnvironmentDependencyExplorerModalProps = {
  environmentId: string
  environmentName: string
  isOpen: boolean
  toggle: () => void
  onSelectFeature: (featureId: number) => void
}

const EnvironmentDependencyExplorerModal: FC<
  EnvironmentDependencyExplorerModalProps
> = ({
  environmentId,
  environmentName,
  isOpen,
  onSelectFeature,
  toggle,
}) => {
  const [filter, setFilter] = useState('')
  const [view, setView] = useState<ExplorerView>('graph')
  const { data, isError, isLoading } = useGetEnvironmentDependencyGraphQuery(
    { environmentId },
    { skip: !isOpen },
  )

  const edgeCount = data?.edges?.length ?? 0
  const rows = useMemo(
    () => filterDependencyEdges(data?.edges ?? [], filter),
    [data?.edges, filter],
  )
  const emptyMessage = dependencyExplorerEmptyMessage(edgeCount, rows.length)

  return (
    <ModalDefault
      title='Dependency explorer'
      isOpen={isOpen}
      toggle={toggle}
      onDismiss={toggle}
      className='modal-lg side-modal'
    >
      <div className='d-flex flex-wrap align-items-center gap-2 mb-3'>
        <span className='text-muted'>Environment</span>
        <span className='badge badge-secondary'>{environmentName}</span>
      </div>
      <p className='text-muted'>
        Read-only map of feature prerequisites. Dependent flags point to the
        prerequisites they require in this environment only.
      </p>
      <Input
        value={filter}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          setFilter(e.target.value)
        }
        placeholder='Filter by flag name'
        className='mb-3'
        aria-label='Filter dependencies by flag name'
      />
      <div className='btn-group mb-3' role='group' aria-label='Explorer view'>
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
      {isLoading && (
        <div className='text-muted py-4' aria-live='polite'>
          Loading dependency graph…
        </div>
      )}
      {isError && (
        <ErrorMessage error='Could not load the dependency graph for this environment.' />
      )}
      {!isLoading && !isError && (
        <>
          {!rows.length ? (
            <div className='text-muted py-3'>{emptyMessage}</div>
          ) : view === 'graph' ? (
            <EnvironmentDependencyGraphSvg
              edges={rows}
              onSelectFeature={onSelectFeature}
            />
          ) : (
            <Table variant='ghost' layout='fixed' highlightRowOnHover>
              <TableHeader>
                <TableRow>
                  <TableColumnHeader>Dependent flag</TableColumnHeader>
                  <TableColumnHeader>Prerequisite</TableColumnHeader>
                  <TableColumnHeader>Segment (rule holder)</TableColumnHeader>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((edge) => {
                  const segment = segmentExplorerCopy(edge.segment)
                  return (
                    <TableRow
                      key={`${edge.feature.id}-${edge.prerequisite.id}-${edge.segment.id}`}
                    >
                      <TableCell className='font-weight-medium'>
                        <Button
                          theme='text'
                          onClick={() => onSelectFeature(edge.feature.id)}
                        >
                          {edge.feature.name}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <Button
                          theme='text'
                          onClick={() => onSelectFeature(edge.prerequisite.id)}
                        >
                          {edge.prerequisite.name}
                        </Button>
                      </TableCell>
                      <TableCell>
                        <Tooltip title={segment.description} place='top'>
                          <span
                            className='d-inline-block text-truncate'
                            style={{ maxWidth: '100%' }}
                            title={segment.name}
                          >
                            {segment.name}
                          </span>
                        </Tooltip>
                        <div className='text-muted small text-truncate'>
                          {segment.description}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </>
      )}
    </ModalDefault>
  )
}

export default EnvironmentDependencyExplorerModal