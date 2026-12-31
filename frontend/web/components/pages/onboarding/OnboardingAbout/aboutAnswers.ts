import type { OnboardingGoal, OnboardingRole } from './aboutOptions'

// Null when the user continued without picking.
export type OnboardingAboutAnswers = {
  role: OnboardingRole | null
  goal: OnboardingGoal | null
}

// 'skipped' keeps people who didn't answer in a breakdown by role, rather than
// dropping them, without recording an answer they didn't give.
export type OnboardingAboutTraits = {
  onboarding_role: OnboardingRole | 'skipped'
  onboarding_goal: OnboardingGoal | 'skipped'
}

export const getAboutTraits = ({
  goal,
  role,
}: OnboardingAboutAnswers): OnboardingAboutTraits => ({
  onboarding_goal: goal ?? 'skipped',
  onboarding_role: role ?? 'skipped',
})
