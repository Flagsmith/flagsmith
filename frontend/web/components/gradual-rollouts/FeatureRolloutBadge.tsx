import { FC } from 'react'
import { useHistory } from 'react-router-dom'
import BareButton from 'components/base/forms/BareButton'
import StatusBadge from 'components/base/StatusBadge'
import { FeatureRollout } from './useFeatureRollout'
import { rolloutPath } from './routes'

type FeatureRolloutBadgeProps = {
  featureRollout: FeatureRollout | null
  projectId: number | string
  environmentId: string
}

const label = ({ percentage, rollout }: FeatureRollout): string => {
  if (rollout.status === 'scheduled') return 'Rollout scheduled'
  if (rollout.status === 'paused') return `Rollout paused · ${percentage}%`
  return `In rollout · ${percentage}%`
}

// Shown next to a feature's name while it is in a gradual rollout. A status
// badge, not a Chip, so it doesn't look like one of the feature's tags.
const FeatureRolloutBadge: FC<FeatureRolloutBadgeProps> = ({
  environmentId,
  featureRollout,
  projectId,
}) => {
  const history = useHistory()
  if (!featureRollout) return null
  const { rollout } = featureRollout

  return (
    <BareButton
      className='ms-2 flex-shrink-0'
      aria-label={`${label(featureRollout)}. Open the rollout`}
      // The row behind it opens the feature, so the badge keeps its own click
      onClick={(e) => {
        e.stopPropagation()
        history.push(rolloutPath(projectId, environmentId, rollout.id))
      }}
    >
      <StatusBadge tone={rollout.status === 'paused' ? 'warning' : 'info'}>
        {label(featureRollout)}
      </StatusBadge>
    </BareButton>
  )
}

export default FeatureRolloutBadge
