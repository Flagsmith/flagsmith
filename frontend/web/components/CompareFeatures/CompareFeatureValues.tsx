import React, { FC, useState } from 'react'
import { useHistory } from 'react-router-dom'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import Loader from 'components/Loader'
import PanelSearch from 'components/PanelSearch'
import { getStore } from 'common/store'
import { useGetEnvironmentsQuery } from 'common/services/useEnvironment'
import { featureStateService } from 'common/services/useFeatureState'
import { ProjectFlag } from 'common/types/responses'
import CompareFeatureEnvironmentRow from './CompareFeatureEnvironmentRow'
import CompareLoadError from './CompareLoadError'

type CompareFeatureValuesProps = {
  projectFlag: ProjectFlag
  projectId: number
}

const CompareFeatureValues: FC<CompareFeatureValuesProps> = ({
  projectFlag,
  projectId,
}) => {
  const history = useHistory()
  const environments = useGetEnvironmentsQuery({ projectId })
  const [compareKey, setCompareKey] = useState<string>()

  const onCloseEditModal = () => {
    history.replace({
      pathname: history.location.pathname,
      search: '?tab=feature-values',
    })
    // Edits in the modal save through the Flux feature store, which doesn't
    // invalidate feature states
    getStore().dispatch(
      featureStateService.util.invalidateTags([
        { id: 'LIST', type: 'FeatureState' },
      ]),
    )
  }

  if (environments.isError) {
    return (
      <CompareLoadError
        message="Couldn't load the environments."
        onRetry={environments.refetch}
      />
    )
  }
  const list = environments.data?.results
  if (!list) {
    return (
      <div className='text-center'>
        <Loader />
      </div>
    )
  }
  const compareTo = list.find((v) => v.api_key === compareKey) ?? list[0]

  return (
    <PanelSearch
      className='mt-4 no-pad'
      title=' Feature Values'
      header={
        <Row className='table-header'>
          <Flex className='table-column px-3'>Environment</Flex>
          <Flex className='flex-row'>
            <div className='table-column compare-features__toggle-column' />
            <Flex className='table-column'>Value</Flex>
          </Flex>
        </Row>
      }
      items={list}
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
