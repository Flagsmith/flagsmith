import React, { useId, useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import SelectableCard, {
  SelectableCardRadioGroup,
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

const PlanGroup = ({ initial }: { initial: Plan | null }) => {
  const [plan, setPlan] = useState<Plan | null>(initial)
  // Each example its own group, so one never unchecks another on the docs page.
  const name = useId()
  return (
    <SelectableCardRadioGroup
      name={name}
      legend='Which plan fits?'
      options={PLANS}
      value={plan}
      onChange={setPlan}
    />
  )
}

export const RadioGroup: Story = { render: () => <PlanGroup initial='team' /> }

// Nothing picked yet.
export const RadioGroupEmpty: Story = {
  render: () => <PlanGroup initial={null} />,
}
