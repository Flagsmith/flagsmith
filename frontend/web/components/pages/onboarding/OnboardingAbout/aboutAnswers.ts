import type { OnboardingGoal, OnboardingRole } from './aboutOptions'

// Null when the user continued without picking.
export type OnboardingAboutAnswers = {
  role: OnboardingRole | null
  goal: OnboardingGoal | null
}
