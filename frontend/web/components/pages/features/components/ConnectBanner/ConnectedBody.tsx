import React, { FC } from 'react'
import Chip from 'components/base/Chip'
import { BodyText } from 'components/base/typography'
import { NextStep } from 'components/connect/nextSteps'

type NextStepOption = { step: NextStep; label: string }

const NEXT_STEPS: NextStepOption[] = [
  { label: 'Roll out to 25% of users', step: 'rollout' },
  { label: 'Run an A/B experiment', step: 'experiment' },
  { label: 'Serve a value, not just on/off', step: 'remote-config' },
]

type ConnectedBodyProps = {
  // Steps with nowhere to go are left out.
  canOpen: (step: NextStep) => boolean
  // Only while the flag is still off.
  showFlip: boolean
  onFlip: () => void
  onNextStep: (step: NextStep) => void
}

const ConnectedBody: FC<ConnectedBodyProps> = ({
  canOpen,
  onFlip,
  onNextStep,
  showFlip,
}) => (
  <div className='d-flex flex-column gap-3'>
    <BodyText>
      Your app read your flags. Try what the same flag can do next:
    </BodyText>
    <div className='d-flex flex-wrap gap-2'>
      {showFlip && (
        <Chip className='font-weight-medium' onClick={onFlip}>
          Flip it and watch your app
        </Chip>
      )}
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
