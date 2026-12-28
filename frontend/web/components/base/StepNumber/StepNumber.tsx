import React, { FC } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import './StepNumber.scss'

export type StepNumberProps = {
  step: number
  className?: string
}

// A numbered marker for a step in a sequence.
const StepNumber: FC<StepNumberProps> = ({ className, step }) => (
  <BodyText
    inline
    size='xs'
    weight='semibold'
    className={cn(
      'ds-step-number d-inline-flex align-items-center justify-content-center flex-shrink-0 rounded-full bg-surface-action',
      className,
    )}
  >
    {step}
  </BodyText>
)

StepNumber.displayName = 'StepNumber'
export default StepNumber
