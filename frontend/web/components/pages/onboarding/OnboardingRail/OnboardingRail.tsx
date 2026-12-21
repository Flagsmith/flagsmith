import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import ThemeToggle from 'components/ThemeToggle'
import ProgressBar from 'components/base/ProgressBar'
import Stepper from 'components/base/Stepper'
import { BodyText } from 'components/base/typography'
import {
  ONBOARDING_STEPS,
  OnboardingStep,
  getOnboardingStepIndex,
} from 'components/pages/onboarding/hooks/onboardingStep'
import './OnboardingRail.scss'

const HELP_URL = 'https://docs.flagsmith.com'

const RAIL_STEPS = ONBOARDING_STEPS.map(({ description, key, name }) => ({
  description,
  key,
  title: name,
}))

export type OnboardingRailProps = {
  step: OnboardingStep
  exitDisabled?: boolean
  onSkip: () => void
  onFinish: () => void
}

type ExitActionProps = Omit<OnboardingRailProps, 'step'> & {
  finished: boolean
}

const ExitAction: FC<ExitActionProps> = ({
  exitDisabled,
  finished,
  onFinish,
  onSkip,
}) =>
  finished ? (
    <Button size='small' onClick={onFinish}>
      Go to my project
    </Button>
  ) : (
    <Button theme='text' disabled={exitDisabled} onClick={onSkip}>
      Skip setup
    </Button>
  )

// A left rail on wide screens, a top bar below the xl breakpoint. Only one is
// displayed at a time, so the other stays out of the accessibility tree.
const OnboardingRail: FC<OnboardingRailProps> = ({ step, ...exit }) => {
  const currentIndex = getOnboardingStepIndex(step)
  const finished = step === 'flip'
  return (
    <>
      <aside className='onboarding-rail flex-column justify-content-between'>
        <div className='d-flex flex-column gap-5'>
          <BodyText size='lg' weight='semibold' className='text-default'>
            Flagsmith
          </BodyText>
          <nav aria-label='Onboarding progress'>
            <Stepper steps={RAIL_STEPS} currentIndex={currentIndex} />
          </nav>
        </div>
        <div className='d-flex flex-column align-items-start gap-3'>
          <a
            className='onboarding-rail__help'
            href={HELP_URL}
            target='_blank'
            rel='noreferrer'
          >
            Get help
          </a>
          <div className='d-flex align-items-center justify-content-between gap-2 w-100'>
            <ExitAction finished={finished} {...exit} />
            <ThemeToggle />
          </div>
        </div>
      </aside>
      <header className='onboarding-topbar align-items-center gap-3'>
        <div className='d-flex flex-column gap-2 flex-fill'>
          <BodyText size='sm' weight='semibold' className='text-default'>
            Step {currentIndex + 1} of {ONBOARDING_STEPS.length} ·{' '}
            {ONBOARDING_STEPS[currentIndex].name}
          </BodyText>
          <ProgressBar
            label='Onboarding progress'
            size='sm'
            segments={ONBOARDING_STEPS.length}
            value={(currentIndex + 1) / ONBOARDING_STEPS.length}
          />
        </div>
        <ThemeToggle />
        <ExitAction finished={finished} {...exit} />
      </header>
    </>
  )
}

export default OnboardingRail
