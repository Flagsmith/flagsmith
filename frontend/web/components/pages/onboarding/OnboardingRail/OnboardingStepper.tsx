import React, { FC } from 'react'
import cn from 'classnames'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import {
  ONBOARDING_STEPS,
  OnboardingStep,
  getOnboardingStepIndex,
} from 'components/pages/onboarding/hooks/onboardingStep'

type OnboardingStepperProps = {
  step: OnboardingStep
}

const OnboardingStepper: FC<OnboardingStepperProps> = ({ step }) => {
  const currentIndex = getOnboardingStepIndex(step)
  return (
    <ol className='onboarding-rail__steps list-unstyled m-0 p-0 d-flex flex-column gap-4'>
      {ONBOARDING_STEPS.map(({ description, key, name }, index) => {
        const done = index < currentIndex
        const current = index === currentIndex
        return (
          <li
            key={key}
            aria-current={current ? 'step' : undefined}
            className={cn('onboarding-rail__step d-flex gap-3', {
              'onboarding-rail__step--current': current,
              'onboarding-rail__step--done': done,
            })}
          >
            <BodyText
              inline
              size='xs'
              weight='semibold'
              className='onboarding-rail__marker'
              aria-hidden
            >
              {done ? <Icon name='checkmark' width={14} /> : index + 1}
            </BodyText>
            <span className='d-flex flex-column'>
              <BodyText inline weight='semibold'>
                {name}
                {done && <span className='visually-hidden'> (done)</span>}
              </BodyText>
              <BodyText
                inline
                size='sm'
                className='onboarding-rail__step-description'
              >
                {description}
              </BodyText>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export default OnboardingStepper
