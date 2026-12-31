import { FC } from 'react'
import cn from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import StepNumber from 'components/base/StepNumber'
import { BodyText } from 'components/base/typography'
import { getStepStatus } from './wizardStepStatus'
import './WizardStepper.scss'

export type WizardStep = {
  title: string
  subtitle: string
}

type WizardStepperProps = {
  steps: WizardStep[]
  currentStep: number
  completedSteps: Set<number>
  // Omit to make completed steps read only.
  onStepClick?: (step: number) => void
  'aria-label'?: string
}

const WizardStepper: FC<WizardStepperProps> = ({
  'aria-label': ariaLabel,
  completedSteps,
  currentStep,
  onStepClick,
  steps,
}) => {
  return (
    <nav className='wizard-sidebar' aria-label={ariaLabel}>
      {steps.map((step, index) => {
        const status = getStepStatus(index, currentStep, completedSteps)
        const isActive = status === 'active'
        const isUpcoming = status === 'upcoming'
        const showConnector = index < steps.length - 1

        const content = (
          <>
            <span className='wizard-step__left'>
              <StepNumber step={index + 1} variant={status} size='lg' />
              {showConnector && <span className='wizard-step__connector' />}
            </span>
            <span className='wizard-step__right'>
              <span className='d-flex align-items-center justify-content-between gap-3'>
                <BodyText
                  inline
                  weight='semibold'
                  className={isUpcoming ? 'text-disabled' : 'text-default'}
                >
                  {step.title}
                </BodyText>
                {status === 'done' && (
                  <BodyText
                    inline
                    size='xs'
                    weight='semibold'
                    className='wizard-step__badge bg-surface-success text-success rounded-full'
                  >
                    Complete
                  </BodyText>
                )}
              </span>
              <BodyText
                inline
                size={isActive ? undefined : 'sm'}
                muted={isActive}
                className={cn({ 'text-disabled': !isActive })}
              >
                {step.subtitle}
              </BodyText>
            </span>
          </>
        )

        // Only a completed step can be revisited, and only when the wizard allows it.
        if (status === 'done' && onStepClick) {
          return (
            <BareButton
              key={index}
              className='wizard-step wizard-step--clickable'
              onClick={() => onStepClick(index)}
            >
              {content}
            </BareButton>
          )
        }

        return (
          <div
            key={index}
            className='wizard-step'
            aria-current={isActive ? 'step' : undefined}
          >
            {content}
          </div>
        )
      })}
    </nav>
  )
}

export default WizardStepper
