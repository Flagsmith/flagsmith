import React from 'react'
import type { Meta, StoryObj } from 'storybook'

import StepNumber from 'components/base/StepNumber'

const meta: Meta<typeof StepNumber> = {
  args: { step: 1 },
  component: StepNumber,
  parameters: { layout: 'padded' },
  title: 'Components/Feedback/StepNumber',
}
export default meta

type Story = StoryObj<typeof StepNumber>

export const Default: Story = {}

export const TwoDigits: Story = { args: { step: 12 } }

export const Sequence: Story = {
  render: () => (
    <div className='d-flex gap-2'>
      <StepNumber step={1} />
      <StepNumber step={2} />
      <StepNumber step={3} />
    </div>
  ),
}

export const StepperStates: Story = {
  render: () => (
    <div className='d-flex gap-2'>
      <StepNumber step={1} variant='done' size='lg' />
      <StepNumber step={2} variant='active' size='lg' />
      <StepNumber step={3} variant='upcoming' size='lg' />
    </div>
  ),
}
