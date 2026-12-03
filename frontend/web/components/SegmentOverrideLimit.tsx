import Row from './base/grid/Row'
import { FC } from 'react'
import Utils from 'common/utils/utils'
import { useGetEnvironmentQuery } from 'common/services/useEnvironment'

type SegmentOverrideLimitType = {
  id: string
  maxSegmentOverridesAllowed?: number
}

const SegmentOverrideLimit: FC<SegmentOverrideLimitType> = ({
  id,
  maxSegmentOverridesAllowed,
}) => {
  const { data } = useGetEnvironmentQuery({ id })

  const segmentOverrideLimitAlert = Utils.calculateRemainingLimitsPercentage(
    data?.total_segment_overrides,
    maxSegmentOverridesAllowed,
  )

  return (
    <Row>
      {Utils.displayLimitAlert(
        'segment overrides',
        segmentOverrideLimitAlert
          ? segmentOverrideLimitAlert.percentage
          : undefined,
      )}
    </Row>
  )
}

export default SegmentOverrideLimit
