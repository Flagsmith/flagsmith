import React, { FC, useState } from 'react'
import Button from 'components/base/forms/Button'
import OnboardingHeader from 'components/pages/onboarding/OnboardingHeader'
import OnboardingChoiceGroup from './OnboardingChoiceGroup'
import {
  GOAL_OPTIONS,
  OnboardingGoal,
  OnboardingRole,
  ROLE_OPTIONS,
} from './aboutOptions'
import './OnboardingAbout.scss'

export type OnboardingAboutAnswers = {
  role: OnboardingRole
  goal: OnboardingGoal
}

export type OnboardingAboutProps = {
  firstName?: string
  onContinue: (answers: OnboardingAboutAnswers) => void
}

const OnboardingAbout: FC<OnboardingAboutProps> = ({
  firstName,
  onContinue,
}) => {
  const [role, setRole] = useState<OnboardingRole>('developer')
  const [goal, setGoal] = useState<OnboardingGoal>('feature_flags')

  return (
    <section className='onboarding-about d-flex flex-column gap-5'>
      <OnboardingHeader
        title={firstName ? `Welcome, ${firstName} 👋` : 'Welcome 👋'}
        subtitle='Two quick questions so we can learn what helps.'
      />
      <OnboardingChoiceGroup
        name='onboarding-role'
        legend='What best describes you?'
        options={ROLE_OPTIONS}
        value={role}
        onChange={setRole}
      />
      <OnboardingChoiceGroup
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
