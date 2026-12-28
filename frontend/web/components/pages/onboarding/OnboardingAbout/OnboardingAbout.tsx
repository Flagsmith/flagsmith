import React, { FC, useState } from 'react'
import Button from 'components/base/forms/Button'
import { BodyText, HeadingText } from 'components/base/typography'
import { SelectableCardRadioGroup } from 'components/base/SelectableCard'
import {
  GOAL_OPTIONS,
  OnboardingGoal,
  OnboardingRole,
  ROLE_OPTIONS,
} from './aboutOptions'
import { OnboardingAboutAnswers } from './aboutAnswers'

export type OnboardingAboutProps = {
  firstName?: string
  onContinue: (answers: OnboardingAboutAnswers) => void
}

const OnboardingAbout: FC<OnboardingAboutProps> = ({
  firstName,
  onContinue,
}) => {
  // Nothing picked up front, so a quick Continue doesn't skew the answers.
  const [role, setRole] = useState<OnboardingRole | null>(null)
  const [goal, setGoal] = useState<OnboardingGoal | null>(null)

  return (
    <section className='d-flex flex-column gap-5'>
      <header className='d-flex flex-column gap-2'>
        <HeadingText level={1} className='mb-0'>
          {firstName ? `Welcome, ${firstName} 👋` : 'Welcome 👋'}
        </HeadingText>
        <BodyText className='text-secondary mb-0'>
          Two quick questions so we can learn what helps.
        </BodyText>
      </header>
      <SelectableCardRadioGroup
        name='onboarding-role'
        legend='What best describes you?'
        options={ROLE_OPTIONS}
        value={role}
        onChange={setRole}
      />
      <SelectableCardRadioGroup
        name='onboarding-goal'
        legend='What brings you to Flagsmith?'
        options={GOAL_OPTIONS}
        value={goal}
        onChange={setGoal}
      />
      <div>
        <Button onClick={() => onContinue({ goal, role })}>Continue</Button>
      </div>
    </section>
  )
}

export default OnboardingAbout
