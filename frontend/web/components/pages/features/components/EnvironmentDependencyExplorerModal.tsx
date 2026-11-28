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

type EnvironmentDependencyExplorerModalProps = {
  environmentId: string
  isOpen: boolean
  toggle: () => void
  onSelectFeature: (featureId: number) => void
}

const EnvironmentDependencyExplorerModal: FC<
  EnvironmentDependencyExplorerModalProps
> = ({ environmentId, isOpen, onSelectFeature, toggle }) => {
  const [filter, setFilter] = useState('')
  const { data, isError, isLoading } = useGetEnvironmentDependencyGraphQuery(
    { environmentId },
    { skip: !isOpen },
  )

  const rows = useMemo(() => {
    const edges = data?.edges ?? []
    const q = filter.trim().toLowerCase()
    if (!q) {
      return edges
    }
    return edges.filter(
      (edge) =>
        edge.feature.name.toLowerCase().includes(q) ||
        edge.prerequisite.name.toLowerCase().includes(q),
    )
  }, [data?.edges, filter])

  return (
    <ModalDefault
      title='Dependency explorer'
      isOpen={isOpen}
      toggle={toggle}
      onDismiss={toggle}
      className='modal-lg side-modal'
    >
      <p className='text-muted'>
        Read-only map of feature prerequisites in this environment. Arrows follow
        &ldquo;depends on&rdquo; direction: the feature is off while its prerequisite
        is off.
      </p>
      <Input
        value={filter}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
          setFilter(e.target.value)
        }
        placeholder='Filter by flag name'
        className='mb-3'
      />
      {isLoading && <div className='text-muted'>Loading…</div>}
      {isError && (
        <ErrorMessage error='Could not load the dependency graph for this environment.' />
      )}
      {!isLoading && !isError && (
        <>
          {rows.length ? (
            <Table variant='ghost' layout='fixed' highlightRowOnHover>
              <TableHeader>
                <TableRow>
                  <TableColumnHeader>Feature</TableColumnHeader>
                  <TableColumnHeader>Depends on</TableColumnHeader>
                  <TableColumnHeader>Segment</TableColumnHeader>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((edge) => (
                  <TableRow key={`${edge.feature.id}-${edge.prerequisite.id}-${edge.segment.id}`}>
                    <TableCell className='font-weight-medium text-truncate'>
                      <Button
                        theme='text'
                        onClick={() => onSelectFeature(edge.feature.id)}
                      >
                        {edge.feature.name}
                      </Button>
                    </TableCell>
                    <TableCell>{edge.prerequisite.name}</TableCell>
                    <TableCell className='text-muted text-truncate'>
                      {edge.segment.name}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className='text-muted py-3'>
              {data?.edges?.length
                ? 'No edges match your filter.'
                : 'No feature prerequisites are configured in this environment.'}
            </div>
          )}
        </>
      )}
    </ModalDefault>
  )
}

export default EnvironmentDependencyExplorerModal