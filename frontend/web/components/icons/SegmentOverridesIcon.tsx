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
  const chip = (
    <span
      className='chip me-2 chip--xs bg-primary text-white'
      style={{ border: 'none' }}
    >
      <SegmentsIcon className='chip-svg-icon' />
      <span>{count}</span>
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

export default SegmentOverridesIcon
