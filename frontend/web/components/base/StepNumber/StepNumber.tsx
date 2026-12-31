import { FC } from 'react'
import cn from 'classnames'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import './StepNumber.scss'

// filled: a standalone step. active, done and upcoming: a step in a stepper.
export type StepNumberVariant = 'filled' | 'active' | 'done' | 'upcoming'
export type StepNumberSize = 'sm' | 'lg'

export type StepNumberProps = {
  step: number
  variant?: StepNumberVariant
  size?: StepNumberSize
  className?: string
}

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
      <>
        <span aria-hidden className='d-inline-flex'>
          <Icon name='checkmark-circle' width={16} />
        </span>
        <span className='visually-hidden'>Step {step}, complete</span>
      </>
    ) : (
      step
    )}
  </BodyText>
)

export default StepNumber
