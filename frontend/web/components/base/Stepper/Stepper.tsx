import React, { FC, ReactNode } from 'react'
import cn from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import { StepStatus, getStepStatus } from './stepStatus'
import './Stepper.scss'

export type StepperStep = {
  key: string
  title: string
  description?: string
  // Overrides the default (done when before the current step), for flows
  // where a later step can already be complete.
  done?: boolean
}

export type StepperOrientation = 'vertical'

export type StepperProps = {
  steps: StepperStep[]
  currentIndex: number
  // Makes done steps clickable, to go back to them
  onStepClick?: (index: number) => void
  orientation?: StepperOrientation
  className?: string
}

type StepContentProps = {
  step: StepperStep
  index: number
  status: StepStatus
}

const StepContent: FC<StepContentProps> = ({ index, status, step }) => (
  <>
    <BodyText
      inline
      size='xs'
      weight='semibold'
      className='ds-stepper__marker'
      aria-hidden
    >
      {status === 'done' ? <Icon name='checkmark' width={14} /> : index + 1}
    </BodyText>
    <span className='ds-stepper__text d-flex'>
      <BodyText inline weight='semibold'>
        {step.title}
        {status === 'done' && <span className='visually-hidden'> (done)</span>}
      </BodyText>
      {step.description && (
        <BodyText inline size='sm' className='ds-stepper__description'>
          {step.description}
        </BodyText>
      )}
    </span>
  </>
)

const Stepper: FC<StepperProps> = ({
  className,
  currentIndex,
  onStepClick,
  orientation = 'vertical',
  steps,
}) => (
  <ol
    className={cn(
      'ds-stepper list-unstyled m-0 p-0 d-flex gap-4',
      `ds-stepper--${orientation}`,
      className,
    )}
  >
    {steps.map((step, index) => {
      const status = getStepStatus(index, currentIndex, step.done)
      const content: ReactNode = (
        <StepContent step={step} index={index} status={status} />
      )
      return (
        <li
          key={step.key}
          aria-current={status === 'current' ? 'step' : undefined}
          className={`ds-stepper__step ds-stepper__step--${status}`}
        >
          {onStepClick && status === 'done' ? (
            <BareButton
              className='ds-stepper__row ds-stepper__button d-flex gap-3'
              onClick={() => onStepClick(index)}
            >
              {content}
            </BareButton>
          ) : (
            <span className='ds-stepper__row d-flex gap-3'>{content}</span>
          )}
        </li>
      )
    })}
  </ol>
)

Stepper.displayName = 'Stepper'
export default Stepper
