import React, { FC } from 'react'
import Button from 'components/base/forms/Button'
import Link from 'components/base/link'
import { ArrowRightIcon, InformationIcon } from 'components/icons'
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
  onFinish: () => void
}

type ExitActionProps = {
  finished: boolean
  onFinish: () => void
}

// Leaving before connecting lives in the status strip ("I'll connect later").
const ExitAction: FC<ExitActionProps> = ({ finished, onFinish }) =>
  finished ? (
    <Button size='small' onClick={onFinish}>
      Go to my project
    </Button>
  ) : null

// A left rail on wide screens, a top bar below the xl breakpoint. Only one is
// displayed at a time, so the other stays out of the accessibility tree.
const OnboardingRail: FC<OnboardingRailProps> = ({ onFinish, step }) => {
  const currentIndex = getOnboardingStepIndex(step)
  const finished = step === 'flip'
  return (
    <>
      <aside className='onboarding-rail flex-column justify-content-between'>
        <div className='d-flex flex-column gap-5'>
          <div className='d-flex align-items-center gap-2'>
            <img
              className='onboarding-rail__logo'
              src='/static/images/nav-logo.png'
              alt=''
            />
            <BodyText size='lg' weight='semibold' className='text-default'>
              Flagsmith
            </BodyText>
          </div>
          <nav aria-label='Onboarding progress'>
            <Stepper steps={RAIL_STEPS} currentIndex={currentIndex} />
          </nav>
        </div>
        <div className='d-flex flex-column gap-4'>
          {finished && (
            <div className='onboarding-rail__done d-flex flex-column gap-2'>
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
          <div className='onboarding-rail__footer d-flex align-items-center justify-content-between'>
            <Link href={HELP_URL} target='_blank'>
              <InformationIcon width={16} />
              Get help
            </Link>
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
        <ExitAction finished={finished} onFinish={onFinish} />
      </header>
    </>
  )
}

export default OnboardingRail
