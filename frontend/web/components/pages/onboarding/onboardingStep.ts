import type { WizardStep } from 'components/base/WizardStepper'
import type { OnboardingConnectionStatus } from './hooks/readOnboardingStatus'

export type OnboardingStep = 'about' | 'install' | 'flip'

export const ONBOARDING_STEPS: (WizardStep & { key: OnboardingStep })[] = [
  { key: 'about', subtitle: 'About you', title: 'Role' },
  { key: 'install', subtitle: 'Pick your SDK and connect', title: 'Install' },
  { key: 'flip', subtitle: 'Watch your app change', title: 'Flip it' },
]

// Null until the connection is known, so a connected environment never shows
// the install step first.
export const getOnboardingStep = ({
  aboutAnswered,
  connection,
}: {
  aboutAnswered: boolean
  connection: OnboardingConnectionStatus
}): OnboardingStep | null => {
  if (!aboutAnswered) return 'about'
  if (connection === 'checking' || connection === 'error') return null
  return connection === 'connected' ? 'flip' : 'install'
}

export const getOnboardingStepIndex = (step: OnboardingStep): number =>
  ONBOARDING_STEPS.findIndex(({ key }) => key === step)

// Every step before the current one is done.
export const getCompletedSteps = (currentIndex: number): Set<number> =>
  new Set(Array.from({ length: currentIndex }, (_, index) => index))
