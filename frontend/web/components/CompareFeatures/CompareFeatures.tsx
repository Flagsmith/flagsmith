import React, { FC, useState } from 'react'
import { useHistory } from 'react-router-dom'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import FlagSelect from 'components/FlagSelect'
import Loader from 'components/Loader'
import PanelSearch from 'components/PanelSearch'
import { getStore } from 'common/store'
import { useGetEnvironmentsQuery } from 'common/services/useEnvironment'
import { featureStateService } from 'common/services/useFeatureState'
import { useGetProjectFlagsQuery } from 'common/services/useProjectFlag'
import CompareFeatureEnvironmentRow from './CompareFeatureEnvironmentRow'
import './CompareFeatures.scss'

type CompareFeaturesProps = {
  projectId: string
}

const CompareFeatures: FC<CompareFeaturesProps> = ({ projectId }) => {
  const history = useHistory()
  const [flagId, setFlagId] = useState<number>()
  const [selectedIndex, setSelectedIndex] = useState(0)
  const flags = useGetProjectFlagsQuery({ project: projectId })
  const environments = useGetEnvironmentsQuery({
    projectId: parseInt(projectId),
  })
  const flag = flags.currentData?.results.find((v) => v.id === flagId)
  const compareTo = environments.data?.results[selectedIndex]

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

  const renderError = (message: string, retry: () => void) => (
    <Banner
      type='error'
      action={
        <Button theme='text' onClick={retry}>
          Retry
        </Button>
      }
    >
      {message}
    </Banner>
  )

  const renderSelect = () => {
    if (flags.isError && !flags.currentData) {
      return renderError("Couldn't load the features.", flags.refetch)
    }
    if (!flags.currentData) {
      return (
        <div className='text-center'>
          <Loader />
        </div>
      )
    }
    return (
      <div className='compare-features__select'>
        <FlagSelect
          flags={flags.currentData.results}
          placeholder='Select a Feature...'
          onChange={(v) => setFlagId(v.id)}
          value={flagId}
        />
      </div>
    )
  }

  const renderValues = () => {
    if (environments.isError) {
      return renderError(
        "Couldn't load the environments.",
        environments.refetch,
      )
    }
    if (!flag || !environments.data || !compareTo) {
      return (
        <div className='text-center'>
          <Loader />
        </div>
      )
    }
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
        items={environments.data.results}
        renderRow={(environment, i) => (
          <CompareFeatureEnvironmentRow
            key={environment.id}
            compareTo={compareTo}
            environment={environment}
            index={i}
            isSelected={selectedIndex === i}
            onCloseEditModal={onCloseEditModal}
            onSelect={() => setSelectedIndex(i)}
            projectFlag={flag}
            projectId={parseInt(projectId)}
          />
        )}
      />
    )
  }

  return (
    <div>
      <div className='col-md-8'>
        <h5 className='mb-1'>Compare Feature Values</h5>
        <p className='fs-small mb-4 lh-sm'>
          Compare a feature's value across all of your environments. Select an
          environment to compare against others.
        </p>
      </div>
      {renderSelect()}
      {flag && renderValues()}
    </div>
  )
}

export default CompareFeatures
