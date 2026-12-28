import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import Link from 'components/base/link'
import ProgressBar from 'components/base/ProgressBar'
import WizardStepper from 'components/base/WizardStepper'
import { BodyText } from 'components/base/typography'
import { ArrowRightIcon, InformationIcon } from 'components/icons'
import Logo from 'components/Logo'
import ThemeToggle from 'components/ThemeToggle'
import {
  getCompletedSteps,
  getOnboardingStepIndex,
  ONBOARDING_STEPS,
  OnboardingStep,
} from 'components/pages/onboarding/onboardingStep'
import './OnboardingRail.scss'

const HELP_URL = 'https://docs.flagsmith.com'

export type OnboardingRailProps = {
  step: OnboardingStep
  onFinish: () => void
}

// A left rail from xl up, a top bar below it. Only one shows at a time.
const OnboardingRail: FC<OnboardingRailProps> = ({ onFinish, step }) => {
  const currentIndex = getOnboardingStepIndex(step)
  const finished = step === 'flip'
  return (
    <>
      <aside className='onboarding-rail d-none d-xl-flex flex-column justify-content-between position-sticky top-0 p-4 bg-surface-subtle border-end'>
        <div className='d-flex flex-column gap-5'>
          <div className='d-flex align-items-center gap-2'>
            <Logo size={28} />
            <BodyText size='lg' weight='semibold'>
              Flagsmith
            </BodyText>
          </div>
          <WizardStepper
            aria-label='Onboarding progress'
            steps={ONBOARDING_STEPS}
            currentStep={currentIndex}
            completedSteps={getCompletedSteps(currentIndex)}
          />
        </div>
        <div className='d-flex flex-column gap-4'>
          {finished && (
            <div className='d-flex flex-column align-items-start gap-2 p-3 rounded-lg bg-surface-action-subtle'>
              <BodyText weight='semibold'>You’re all set</BodyText>
              <BodyText size='sm' muted>
                Your flag is live. Take it from here.
              </BodyText>
              <Button size='small' className='mt-1 gap-1' onClick={onFinish}>
                Go to my project
                <ArrowRightIcon width={16} />
              </Button>
            </div>
          )}
          <div className='d-flex align-items-center justify-content-between pt-3 border-top'>
            <Link href={HELP_URL} target='_blank'>
              <InformationIcon width={16} aria-hidden />
              Get help
            </Link>
            <ThemeToggle />
          </div>
        </div>
      </aside>
      <header className='onboarding-topbar d-flex d-xl-none align-items-center gap-3 position-sticky top-0 p-3 bg-surface-subtle border-bottom'>
        <div className='d-flex flex-column gap-2 flex-fill'>
          <BodyText size='sm' weight='semibold'>
            Step {currentIndex + 1} of {ONBOARDING_STEPS.length} ·{' '}
            {ONBOARDING_STEPS[currentIndex].title}
          </BodyText>
          <ProgressBar
            label='Onboarding progress'
            size='sm'
            segments={ONBOARDING_STEPS.length}
            value={(currentIndex + 1) / ONBOARDING_STEPS.length}
          />
        </div>
        <ThemeToggle />
        {finished && (
          <Button size='small' onClick={onFinish}>
            Go to my project
          </Button>
        )}
      </header>
    </>
  )
}

export default OnboardingRail
