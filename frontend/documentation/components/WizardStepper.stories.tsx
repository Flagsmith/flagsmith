import type { Meta, StoryObj } from 'storybook'

import WizardStepper from 'components/base/WizardStepper'

const STEPS = [
  { subtitle: 'About you', title: 'Role' },
  { subtitle: 'Pick your SDK and connect', title: 'Install' },
  { subtitle: 'Watch your app change', title: 'Flip it' },
]

const meta: Meta<typeof WizardStepper> = {
  args: {
    'aria-label': 'Setup progress',
    completedSteps: new Set<number>(),
    currentStep: 0,
    steps: STEPS,
  },
  component: WizardStepper,
  parameters: { layout: 'padded' },
  title: 'Components/Navigation/WizardStepper',
}
export default meta

type Story = StoryObj<typeof WizardStepper>

export const FirstStep: Story = {}

export const MidWay: Story = {
  args: { completedSteps: new Set([0]), currentStep: 1 },
}

// Completed steps can be revisited.
export const Clickable: Story = {
  args: {
    completedSteps: new Set([0, 1]),
    currentStep: 2,
    onStepClick: () => {},
  },
}
