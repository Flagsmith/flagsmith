import type { OnboardingGoal, OnboardingRole } from './aboutOptions'

// Null when the user continued without picking.
export type OnboardingAboutAnswers = {
  role: OnboardingRole | null
  goal: OnboardingGoal | null
}

export type OnboardingAboutTraits = {
  onboarding_role?: OnboardingRole
  onboarding_goal?: OnboardingGoal
}

// Only what the user picked, so a skipped question never records an answer.
export const getAboutTraits = ({
  goal,
  role,
}: OnboardingAboutAnswers): OnboardingAboutTraits => ({
  ...(role ? { onboarding_role: role } : {}),
  ...(goal ? { onboarding_goal: goal } : {}),
})
