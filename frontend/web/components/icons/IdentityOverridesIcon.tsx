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
  const chip = (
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
  )
  // The button wraps only the chip; the tooltip renders beside it
  return (
    <div>
      <Tooltip
        title={
          onClick ? (
            <BareButton aria-label={label} onClick={onClick}>
              {chip}
            </BareButton>
          ) : (
            chip
          )
        }
        place='top'
      >
        {label}
      </Tooltip>
    </div>
  )
}

export default IdentityOverridesIcon
