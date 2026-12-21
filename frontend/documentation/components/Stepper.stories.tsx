import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import Stepper, { StepperStep } from 'components/base/Stepper'

const STEPS: StepperStep[] = [
  { description: 'About you', key: 'about', title: 'Role' },
  {
    description: 'Pick your SDK and connect',
    key: 'install',
    title: 'Install',
  },
  { description: 'Watch your app change', key: 'flip', title: 'Flip it' },
]

const meta: Meta<typeof Stepper> = {
  args: { currentIndex: 1, steps: STEPS },
  component: Stepper,
  parameters: { layout: 'centered' },
  title: 'Components/Navigation/Stepper',
}
export default meta

type Story = StoryObj<typeof Stepper>

export const FirstStep: Story = { args: { currentIndex: 0 } }

export const MiddleStep: Story = {}

export const LastStep: Story = { args: { currentIndex: 2 } }

export const TitlesOnly: Story = {
  args: { steps: STEPS.map(({ key, title }) => ({ key, title })) },
}

export const LaterStepAlreadyDone: Story = {
  args: {
    currentIndex: 0,
    steps: STEPS.map((step, index) => ({ ...step, done: index === 1 })),
  },
}

const ClickableSteps = () => {
  const [currentIndex, setCurrentIndex] = useState(2)
  return (
    <Stepper
      steps={STEPS}
      currentIndex={currentIndex}
      onStepClick={setCurrentIndex}
    />
  )
}

export const ClickableDoneSteps: Story = { render: () => <ClickableSteps /> }
