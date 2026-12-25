import { FC } from 'react'
import Constants from 'common/constants'
import { HealthEvent } from 'common/types/responses'
import BareButton from 'components/base/forms/BareButton'
import Tooltip from 'components/Tooltip'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'

type UnhealthyFlagWarningType = {
  featureUnhealthyEvents?: HealthEvent[]
  onClick?: () => void
}

const UnhealthyFlagWarning: FC<UnhealthyFlagWarningType> = ({
  featureUnhealthyEvents,
  onClick,
}) => {
  if (!featureUnhealthyEvents?.length) return null

  const count = featureUnhealthyEvents.length
  const message = (
    <BodyText
      inline
      size='xs'
      style={{ color: Constants.featureHealth.unhealthyColor }}
    >
      This feature has {count} active alert{count > 1 ? 's' : ''}. Check them in
      the 'Feature Health' tab.
      <Icon
        className='ms-1 align-text-bottom'
        fill={Constants.featureHealth.unhealthyColor}
        name='warning'
        width={14}
      />
    </BodyText>
  )

  return (
    <Tooltip
      title={
        onClick ? <BareButton onClick={onClick}>{message}</BareButton> : message
      }
    >
      This feature is tagged as unhealthy in one or more environments.
    </Tooltip>
  )
}

export default UnhealthyFlagWarning
