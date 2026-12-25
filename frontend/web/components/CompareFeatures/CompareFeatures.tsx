import React, { FC, useState } from 'react'
import { BodyText, HeadingText } from 'components/base/typography'
import FlagSelect from 'components/FlagSelect'
import Loader from 'components/Loader'
import { useGetProjectFlagsQuery } from 'common/services/useProjectFlag'
import CompareFeatureValues from './CompareFeatureValues'
import EmptyState from 'components/EmptyState'
import './CompareFeatures.scss'

type CompareFeaturesProps = {
  projectId: string
}

const CompareFeatures: FC<CompareFeaturesProps> = ({ projectId }) => {
  const [flagId, setFlagId] = useState<number>()
  const flags = useGetProjectFlagsQuery({ project: projectId })
  const flag = flags.currentData?.results.find((v) => v.id === flagId)

  const renderSelect = () => {
    if (flags.isError && !flags.currentData) {
      return (
        <EmptyState
          status='error'
          title="Couldn't load the features"
          onRetry={flags.refetch}
        />
      )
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

  return (
    <div>
      <div className='col-md-8 d-grid gap-1 mb-4'>
        <HeadingText level={5}>Compare Feature Values</HeadingText>
        <BodyText size='sm'>
          Compare a feature's value across all of your environments. Select an
          environment to compare against others.
        </BodyText>
      </div>
      {renderSelect()}
      {flag && (
        <CompareFeatureValues
          projectFlag={flag}
          projectId={parseInt(projectId)}
        />
      )}
    </div>
  )
}

export default CompareFeatures
