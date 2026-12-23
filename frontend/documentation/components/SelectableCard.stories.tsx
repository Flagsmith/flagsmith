import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import SelectableCard, {
  SelectableCardRadio,
  SelectableCardRadioGroup,
  SelectableCardRadioGroupLayout,
  SelectableCardRadioOption,
} from 'components/base/SelectableCard'

type Plan = 'starter' | 'team' | 'enterprise'

const PLANS: SelectableCardRadioOption<Plan>[] = [
  { description: 'For side projects.', title: 'Starter', value: 'starter' },
  { description: 'For growing teams.', title: 'Team', value: 'team' },
  {
    description: 'For large organisations with extra needs.',
    title: 'Enterprise',
    value: 'enterprise',
  },
]

const meta: Meta<typeof SelectableCard> = {
  args: {
    description: 'Ship safely, turn things on and off.',
    onClick: () => {},
    title: 'Feature flags',
  },
  component: SelectableCard,
  parameters: { layout: 'padded' },
  title: 'Components/Forms/SelectableCard',
}
export default meta

type Story = StoryObj<typeof SelectableCard>

export const Default: Story = {}

export const Selected: Story = { args: { selected: true } }

export const Disabled: Story = { args: { disabled: true } }

export const WithBadge: Story = {
  args: { badge: { label: 'Recommended', variant: 'primary' } },
}

export const RadioChecked: Story = {
  render: () => (
    <SelectableCardRadio
      name='single'
      value='team'
      checked
      onChange={() => {}}
      title='Team'
      description='For growing teams.'
    />
  ),
}

export const RadioUnchecked: Story = {
  render: () => (
    <SelectableCardRadio
      name='single'
      value='team'
      checked={false}
      onChange={() => {}}
      title='Team'
      description='For growing teams.'
    />
  ),
}

const PlanGroup = ({ layout }: { layout?: SelectableCardRadioGroupLayout }) => {
  const [plan, setPlan] = useState<Plan>('team')
  return (
    <SelectableCardRadioGroup
      name={`plan-${layout}`}
      legend='Which plan fits?'
      options={PLANS}
      value={plan}
      onChange={setPlan}
      layout={layout}
    />
  )
}

export const RadioGroupGrid: Story = { render: () => <PlanGroup /> }

export const RadioGroupStack: Story = {
  render: () => <PlanGroup layout='stack' />,
}
