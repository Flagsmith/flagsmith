import { FC } from 'react'
import cn from 'classnames'
import StepNumber from 'components/base/StepNumber'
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

type StepStatus = 'done' | 'active' | 'upcoming'

const getStatus = (
  index: number,
  currentStep: number,
  completedSteps: Set<number>,
): StepStatus => {
  if (completedSteps.has(index) && index !== currentStep) return 'done'
  if (index === currentStep) return 'active'
  return 'upcoming'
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
        const status = getStatus(index, currentStep, completedSteps)
        const isClickable = status === 'done' && !!onStepClick
        const showConnector = index < steps.length - 1

        return (
          <div
            key={index}
            className={cn(`wizard-step wizard-step--${status}`, {
              'wizard-step--clickable': isClickable,
            })}
            onClick={isClickable ? () => onStepClick?.(index) : undefined}
            role={isClickable ? 'button' : undefined}
            aria-current={status === 'active' ? 'step' : undefined}
            tabIndex={isClickable ? 0 : undefined}
            onKeyDown={
              isClickable
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') onStepClick?.(index)
                  }
                : undefined
            }
          >
            <div className='wizard-step__left'>
              <StepNumber step={index + 1} variant={status} size='lg' />
              {showConnector && <div className='wizard-step__connector' />}
            </div>

            <div className='wizard-step__right'>
              <div className='wizard-step__header'>
                <span className='wizard-step__title'>{step.title}</span>
                {status === 'done' && (
                  <span className='wizard-step__badge'>Complete</span>
                )}
              </div>
              <span className='wizard-step__subtitle'>{step.subtitle}</span>
            </div>
          </div>
        )
      })}
    </nav>
  )
}

export default WizardStepper
