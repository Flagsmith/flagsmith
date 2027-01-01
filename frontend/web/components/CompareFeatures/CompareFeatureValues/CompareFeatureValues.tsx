import React, { FC } from 'react'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import Loader from 'components/Loader'
import PanelSearch from 'components/PanelSearch'
import { ProjectFlag } from 'common/types/responses'
import CompareFeatureEnvironmentRow from 'components/CompareFeatures/CompareFeatureEnvironmentRow'
import EmptyState from 'components/EmptyState'
import { useComparedEnvironment } from 'components/CompareFeatures/hooks/useComparedEnvironment'
import './CompareFeatureValues.scss'

type CompareFeatureValuesProps = {
  projectFlag: ProjectFlag
  projectId: number
}

const CompareFeatureValues: FC<CompareFeatureValuesProps> = ({
  projectFlag,
  projectId,
}) => {
  const {
    compareTo,
    environments,
    isError,
    onCloseEditModal,
    refetch,
    setCompareKey,
  } = useComparedEnvironment(projectId)

  if (isError && !environments) {
    return (
      <EmptyState
        status='error'
        title="Couldn't load the environments"
        onRetry={refetch}
      />
    )
  }
  if (!environments) {
    return (
      <div className='text-center'>
        <Loader />
      </div>
    )
  }

  return (
    <PanelSearch
      className='mt-4 no-pad'
      title='Feature Values'
      header={
        <Row className='table-header'>
          <Flex className='table-column px-3'>Environment</Flex>
          <Flex className='flex-row'>
            <div className='table-column compare-feature-values__toggle-column' />
            <Flex className='table-column'>Value</Flex>
          </Flex>
        </Row>
      }
      items={environments}
      renderRow={(environment, i) => (
        <CompareFeatureEnvironmentRow
          key={environment.id}
          compareTo={compareTo ?? environment}
          environment={environment}
          index={i}
          onCloseEditModal={onCloseEditModal}
          onCompare={() => setCompareKey(environment.api_key)}
          projectFlag={projectFlag}
          projectId={projectId}
        />
      )}
    />
  )
}

export default CompareFeatureValues
