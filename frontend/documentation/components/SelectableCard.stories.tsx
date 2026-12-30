import type { Meta, StoryObj } from 'storybook'

import SelectableCard from 'components/base/SelectableCard'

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

export const PrimaryBadge: Story = {
  args: { badge: { label: 'Recommended', variant: 'primary' } },
}

export const SecondaryBadge: Story = {
  args: { badge: { label: 'Beta', variant: 'secondary' } },
}
