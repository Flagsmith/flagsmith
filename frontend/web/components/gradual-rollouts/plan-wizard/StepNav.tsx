import { FC, useMemo } from 'react'
import ProgressBar from 'components/base/ProgressBar'
import WizardStepper, { WizardStep } from 'components/base/WizardStepper'
import { BodyText } from 'components/base/typography'
import { useBreakpoint } from 'common/hooks/useBreakpoint'
import 'components/gradual-rollouts/GradualRollouts.scss'

type StepNavProps = {
  steps: WizardStep[]
  current: number
  // Steps up to here have been visited and can be clicked
  reached: number
  onSelect: (step: number) => void
}

// The DS WizardStepper on desktop; "Step 2 of 4" with a bar on phones
const StepNav: FC<StepNavProps> = ({ current, onSelect, reached, steps }) => {
  const isPhone = useBreakpoint('isPhone')
  const completed = useMemo(
    () =>
      new Set(
        Array.from({ length: reached + 1 }, (_, i) => i).filter(
          (i) => i !== current,
        ),
      ),
    [current, reached],
  )

  if (isPhone) {
    return (
      <div className='gr-col gap-2'>
        <BodyText size='sm' muted>
          Step {current + 1} of {steps.length} · {steps[current].title}
        </BodyText>
        <ProgressBar
          size='sm'
          segments={steps.length}
          value={(current + 1) / steps.length}
          label='Plan steps'
        />
      </div>
    )
  }

  return (
    <WizardStepper
      aria-label='Plan steps'
      steps={steps}
      currentStep={current}
      completedSteps={completed}
      onStepClick={onSelect}
    />
  )
}

export default StepNav
