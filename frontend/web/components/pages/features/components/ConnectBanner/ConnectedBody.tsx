import React, { FC } from 'react'
import Chip from 'components/base/Chip'
import { BodyText } from 'components/base/typography'
import { NextStep } from 'components/connect/nextSteps'

type NextStepOption = { step: NextStep; label: string }

// The same three ways onboarding offers after the first evaluation.
const NEXT_STEPS: NextStepOption[] = [
  { label: 'Gradual rollout', step: 'rollout' },
  { label: 'Experiment', step: 'experiment' },
  { label: 'Remote config', step: 'remote-config' },
]

type ConnectedBodyProps = {
  // Steps with nowhere to go are left out.
  canOpen: (step: NextStep) => boolean
  onNextStep: (step: NextStep) => void
}

const ConnectedBody: FC<ConnectedBodyProps> = ({ canOpen, onNextStep }) => (
  <div className='d-grid gap-3'>
    <BodyText>
      Your app read your flags. Try what the same flag can do next:
    </BodyText>
    <div className='d-flex flex-wrap gap-2'>
      {NEXT_STEPS.filter(({ step }) => canOpen(step)).map(({ label, step }) => (
        <Chip
          key={step}
          className='font-weight-medium'
          onClick={() => onNextStep(step)}
        >
          {label}
        </Chip>
      ))}
    </div>
  </div>
)

export default ConnectedBody
