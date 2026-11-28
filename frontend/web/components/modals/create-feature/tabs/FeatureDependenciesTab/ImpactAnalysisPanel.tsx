import { FC, useMemo, useState } from 'react'
import { FeatureDependencyImpact } from 'common/types/responses'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Table, {
  TableBody,
  TableCell,
  TableColumnHeader,
  TableHeader,
  TableRow,
} from 'components/base/Table'
import DependenciesPanel from './DependenciesPanel'
import { formatImpactPath } from './impactPath'

type ImpactAnalysisPanelProps = {
  featureName: string
  impact: FeatureDependencyImpact
  onSelectFeature: (featureId: number) => void
}

const ImpactAnalysisPanel: FC<ImpactAnalysisPanelProps> = ({
  featureName,
  impact,
  onSelectFeature,
}) => {
  const [exploreDisabled, setExploreDisabled] = useState(false)

  const downstreamRows = useMemo(
    () => impact.transitive_dependents,
    [impact.transitive_dependents],
  )

  const highlightedIds = useMemo(() => {
    if (!exploreDisabled) {
      return new Set<number>()
    }
    return new Set(downstreamRows.map((row) => row.dependent.id))
  }, [downstreamRows, exploreDisabled])

  return (
  <>
    <h5 className='mt-4 mb-2'>Dependency impact</h5>
    <div className='text-muted mb-3'>
      Structural links only: features that depend on <strong>{featureName}</strong>{' '}
      directly or through other prerequisites. No live flag values are changed.
    </div>

    <Button
      theme={exploreDisabled ? 'primary' : 'outline'}
      size='small'
      className='mb-3'
      onClick={() => setExploreDisabled((value) => !value)}
    >
      {exploreDisabled
        ? 'Hide disable impact'
        : `Explore if ${featureName} were disabled`}
    </Button>

    {exploreDisabled && (
      <Banner type='warning' className='mb-3'>
        If <strong>{featureName}</strong> is off, dependent flags may evaluate as
        off in this environment while their prerequisites are not satisfied. This is
        configuration reachability, not a live simulation.
      </Banner>
    )}

    {downstreamRows.length ? (
      <DependenciesPanel>
        <Table variant='ghost' layout='fixed' highlightRowOnHover>
          <TableHeader>
            <TableRow>
              <TableColumnHeader>Feature</TableColumnHeader>
              <TableColumnHeader>Dependency path</TableColumnHeader>
            </TableRow>
          </TableHeader>
          <TableBody>
            {downstreamRows.map((row) => (
              <TableRow
                key={row.dependent.id}
                className={
                  highlightedIds.has(row.dependent.id) ? 'table-active' : undefined
                }
              >
                <TableCell className='font-weight-medium'>
                  <Button
                    theme='text'
                    onClick={() => onSelectFeature(row.dependent.id)}
                  >
                    {row.dependent.name}
                  </Button>
                </TableCell>
                <TableCell className='text-muted text-truncate'>
                  {formatImpactPath(featureName, row.path)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </DependenciesPanel>
    ) : (
      <DependenciesPanel>
        <div className='text-muted py-3'>
          No other flags in this environment depend on <strong>{featureName}</strong>.
        </div>
      </DependenciesPanel>
    )}

  {(!!impact.referencing_segments?.length ||
    impact.code_reference_count > 0) && (
      <div className='text-muted mt-3 small'>
        {impact.referencing_segments?.length ? (
          <div>
            Referenced in {impact.referencing_segments.length} segment rule
            {impact.referencing_segments.length === 1 ? '' : 's'} in this
            environment.
          </div>
        ) : null}
        {impact.code_reference_count > 0 ? (
          <div>
            {impact.code_reference_count} stored code reference scan
            {impact.code_reference_count === 1 ? '' : 's'} (usage evidence, not a
            configuration dependency).
          </div>
        ) : null}
      </div>
    )}
  </>
  )
}

export default ImpactAnalysisPanel