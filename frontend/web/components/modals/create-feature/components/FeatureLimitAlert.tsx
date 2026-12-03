import { FC, useEffect } from 'react'
import Utils from 'common/utils/utils'
import { useGetProjectQuery } from 'common/services/useProject'

type FeatureLimitAlertType = {
  projectId: string | number
  onChange?: (limitAlert: { percentage: number; limit: number }) => void
}

const FeatureLimitAlert: FC<FeatureLimitAlertType> = ({
  onChange,
  projectId,
}) => {
  const { data: project } = useGetProjectQuery({
    id: typeof projectId === 'string' ? parseInt(projectId, 10) : projectId,
  })

  const maxFeatures = project?.max_features_allowed ?? undefined
  const featureLimitAlert = Utils.calculateRemainingLimitsPercentage(
    project?.total_features,
    maxFeatures,
  )

  useEffect(() => {
    if (onChange && featureLimitAlert) {
      onChange({ ...featureLimitAlert, limit: maxFeatures ?? 0 })
    }
    //eslint-disable-next-line
  }, [project?.total_features, project?.max_features_allowed])

  if (!featureLimitAlert || !featureLimitAlert.percentage) {
    return null
  }

  return (
    <>{Utils.displayLimitAlert('features', featureLimitAlert.percentage)}</>
  )
}

export default FeatureLimitAlert
