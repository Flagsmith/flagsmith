import React, { FC, useEffect } from 'react'
import Accordion from 'components/base/Accordion'
import Loader from 'components/Loader'
import { useGetEnvironmentMetricsQuery } from 'common/services/useEnvironment'
import EnvironmentMetric from './EnvironmentMetric'
import { getExtraMetricsData } from './constants'

interface EnvironmentMetricsListProps {
  environmentId: string
  projectId: number
  forceRefetch?: boolean
}

const EnvironmentMetricsList: FC<EnvironmentMetricsListProps> = ({
  environmentId,
  forceRefetch,
  projectId,
}) => {
  const { data, isLoading, refetch } = useGetEnvironmentMetricsQuery(
    {
      id: environmentId,
    },
    {
      skip: !environmentId,
    },
  )

  const extraMetricsData = getExtraMetricsData(projectId, environmentId)

  useEffect(() => {
    if (forceRefetch) {
      refetch()
    }
  }, [forceRefetch, refetch])

  return (
    <Accordion
      className='mb-3'
      disabled={isLoading}
      title={
        <>
          Summary
          {isLoading && (
            <Loader fill='currentColor' width='15px' height='15px' />
          )}
        </>
      }
    >
      <div className='flex gap-2'>
        <div className='metrics-grid'>
          {data?.metrics.map((metric) => (
            <EnvironmentMetric
              key={metric.name}
              label={metric.description}
              value={metric.value}
              link={extraMetricsData?.[metric.name]?.link}
              tooltip={extraMetricsData?.[metric.name]?.tooltip}
            />
          ))}
        </div>
      </div>
    </Accordion>
  )
}

export default EnvironmentMetricsList
