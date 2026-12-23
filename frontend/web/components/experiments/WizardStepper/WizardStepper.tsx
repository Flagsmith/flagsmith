import { FC } from 'react'
import Stepper, { StepperStep } from 'components/base/Stepper'
import './WizardStepper.scss'

const STEPS: Omit<StepperStep, 'done'>[] = [
  {
    description: 'Name, hypothesis, and the flag to experiment on',
    key: 'setup',
    title: 'Setup',
  },
  {
    description:
      "Choose the audience, how much traffic enters and how it's split",
    key: 'rollout',
    title: 'Rollout configuration',
  },
  {
    description: 'Pick the metrics that determine success',
    key: 'measurement',
    title: 'Measurement',
  },
  {
    description: 'Review your configuration and launch',
    key: 'review',
    title: 'Review & Launch',
  },
]

type WizardStepperProps = {
  currentStep: number
  completedSteps: Set<number>
  onStepClick: (step: number) => void
}

const WizardStepper: FC<WizardStepperProps> = ({
  completedSteps,
  currentStep,
  onStepClick,
}) => (
  <nav className='wizard-sidebar' aria-label='Experiment setup steps'>
    <Stepper
      steps={STEPS.map((step, index) => ({
        ...step,
        done: completedSteps.has(index),
      }))}
      currentIndex={currentStep}
      onStepClick={onStepClick}
    />
  </nav>
)

export default WizardStepper
