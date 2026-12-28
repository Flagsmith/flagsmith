import React, { useId, useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import { RadioCardGroup, RadioCardOption } from 'components/base/RadioCard'

type Plan = 'starter' | 'team' | 'enterprise'

const PLANS: RadioCardOption<Plan>[] = [
  { description: 'For side projects.', title: 'Starter', value: 'starter' },
  { description: 'For growing teams.', title: 'Team', value: 'team' },
  {
    description: 'For large organisations with extra needs.',
    title: 'Enterprise',
    value: 'enterprise',
  },
]

const PlanGroup = ({ initial }: { initial: Plan | null }) => {
  const [plan, setPlan] = useState<Plan | null>(initial)
  // Each example its own group, so one never unchecks another on the docs page.
  const name = useId()
  return (
    <RadioCardGroup
      name={name}
      legend='Which plan fits?'
      options={PLANS}
      value={plan}
      onChange={setPlan}
    />
  )
}

const meta: Meta<typeof RadioCardGroup> = {
  component: RadioCardGroup,
  parameters: { layout: 'padded' },
  title: 'Components/Forms/RadioCard',
}
export default meta

type Story = StoryObj<typeof RadioCardGroup>

export const Group: Story = { render: () => <PlanGroup initial='team' /> }

// Nothing picked yet.
export const GroupEmpty: Story = { render: () => <PlanGroup initial={null} /> }
