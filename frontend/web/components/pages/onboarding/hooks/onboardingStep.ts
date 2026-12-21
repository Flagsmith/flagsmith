export type OnboardingStep = 'about' | 'install' | 'flip'

export type OnboardingStepMeta = {
  key: OnboardingStep
  name: string
  description: string
}

export const ONBOARDING_STEPS: OnboardingStepMeta[] = [
  { description: 'About you', key: 'about', name: 'Role' },
  { description: 'Pick your SDK and connect', key: 'install', name: 'Install' },
  { description: 'Watch your app change', key: 'flip', name: 'Flip it' },
]

export const getOnboardingStep = ({
  aboutAnswered,
  connected,
}: {
  aboutAnswered: boolean
  connected: boolean
}): OnboardingStep => {
  if (!aboutAnswered) return 'about'
  return connected ? 'flip' : 'install'
}

export const getOnboardingStepIndex = (step: OnboardingStep): number =>
  ONBOARDING_STEPS.findIndex(({ key }) => key === step)
