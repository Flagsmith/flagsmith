import React, { FC } from 'react'
import cn from 'classnames'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import './StepNumber.scss'

// filled: a standalone step. active, done and upcoming: a step in a stepper.
export type StepNumberVariant = 'filled' | 'active' | 'done' | 'upcoming'
// sm is 22px, lg is 32px
export type StepNumberSize = 'sm' | 'lg'

export type StepNumberProps = {
  step: number
  variant?: StepNumberVariant
  size?: StepNumberSize
  className?: string
}

// A numbered marker for a step in a sequence. Done shows a tick instead.
const StepNumber: FC<StepNumberProps> = ({
  className,
  size = 'sm',
  step,
  variant = 'filled',
}) => (
  <BodyText
    inline
    size='xs'
    weight='semibold'
    className={cn(
      'ds-step-number d-inline-flex align-items-center justify-content-center flex-shrink-0 rounded-full',
      `ds-step-number--${variant}`,
      `ds-step-number--${size}`,
      className,
    )}
  >
    {variant === 'done' ? (
      <Icon name='checkmark-circle' width={16} aria-label={`Step ${step}`} />
    ) : (
      step
    )}
  </BodyText>
)

StepNumber.displayName = 'StepNumber'
export default StepNumber
