import type { SelectableCardRadioOption } from 'components/base/SelectableCard'

export type OnboardingRole = 'developer' | 'product_manager' | 'other'
export type OnboardingGoal =
  | 'feature_flags'
  | 'experiments'
  | 'remote_config'
  | 'exploring'

export const ROLE_OPTIONS: SelectableCardRadioOption<OnboardingRole>[] = [
  {
    description: 'I’ll add Flagsmith to the code myself.',
    title: 'Developer',
    value: 'developer',
  },
  {
    description: 'I’ll manage releases and experiments.',
    title: 'Product or project manager',
    value: 'product_manager',
  },
  {
    description: 'Design, marketing, support…',
    title: 'Something else',
    value: 'other',
  },
]

export const GOAL_OPTIONS: SelectableCardRadioOption<OnboardingGoal>[] = [
  {
    description: 'Ship safely, turn things on and off.',
    title: 'Feature flags',
    value: 'feature_flags',
  },
  {
    description: 'A/B test what works.',
    title: 'Experiments',
    value: 'experiments',
  },
  {
    description: 'Change values without a deploy.',
    title: 'Remote config',
    value: 'remote_config',
  },
  {
    description: 'Seeing what it can do.',
    title: 'Just exploring',
    value: 'exploring',
  },
]
