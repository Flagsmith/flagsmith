import React, { FC, FormEvent } from 'react'
import BareButton from 'components/base/forms/BareButton'
import Tooltip from 'components/Tooltip'
import UsersIcon from './UsersIcon'

type IdentityOverridesIconType = {
  count: number | null
  showPlusIndicator?: boolean
  onClick?: (e: FormEvent) => void
}

const IdentityOverridesIcon: FC<IdentityOverridesIconType> = ({
  count,
  onClick,
  showPlusIndicator,
}) => {
  if (!count) {
    return null
  }
  const plusIndicatorText = showPlusIndicator ? '+' : ''
  const label = `${count}${plusIndicatorText} Identity Override${
    count !== 1 || showPlusIndicator ? 's' : ''
  }`
  const Wrapper = onClick ? BareButton : 'div'
  return (
    <Wrapper aria-label={onClick ? label : undefined} onClick={onClick}>
      <Tooltip
        title={
          <span
            className='chip me-2 chip--xs bg-primary text-white'
            style={{ border: 'none' }}
          >
            <UsersIcon className='chip-svg-icon' />
            <span>
              {count}
              {plusIndicatorText}
            </span>
          </span>
        }
        place='top'
      >
        {label}
      </Tooltip>
    </Wrapper>
  )
}

export default IdentityOverridesIcon
