import React, { FC, FormEvent } from 'react'
import BareButton from 'components/base/forms/BareButton'
import SegmentsIcon from './SegmentsIcon'
import Tooltip from 'components/Tooltip'

type SegmentOverridesIconType = {
  count: number | null
  onClick?: (e: FormEvent) => void
}

const SegmentOverridesIcon: FC<SegmentOverridesIconType> = ({
  count,
  onClick,
}) => {
  if (!count) {
    return null
  }
  const label = `${count} Segment Override${count !== 1 ? 's' : ''}`
  const Wrapper = onClick ? BareButton : 'div'
  return (
    <Wrapper aria-label={onClick ? label : undefined} onClick={onClick}>
      <Tooltip
        title={
          <span
            className='chip me-2 chip--xs bg-primary text-white'
            style={{ border: 'none' }}
          >
            <SegmentsIcon className='chip-svg-icon' />
            <span>{count}</span>
          </span>
        }
        place='top'
      >
        {label}
      </Tooltip>
    </Wrapper>
  )
}

export default SegmentOverridesIcon
