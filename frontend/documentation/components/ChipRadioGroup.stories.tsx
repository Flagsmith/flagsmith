import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import Chip from 'components/base/Chip'
import ChipRadioGroup, {
  ChipRadioGroupProps,
  ChipRadioOption,
} from 'components/base/ChipRadioGroup'
import Icon from 'components/icons/Icon'

type Choice = 'ai' | 'curl' | 'sdk'

const OPTIONS: ChipRadioOption<Choice>[] = [
  { id: 'sdk', label: 'Add the SDK' },
  { id: 'ai', label: 'Ask your AI assistant' },
  { id: 'curl', label: 'Run one command' },
]

const meta: Meta<typeof ChipRadioGroup<Choice>> = {
  args: { 'aria-label': 'Ways to connect', options: OPTIONS, value: 'sdk' },
  component: ChipRadioGroup,
  parameters: {
    chromatic: { disableSnapshot: false },
    docs: {
      description: {
        component:
          'A single select radiogroup of Chips. The selected chip is accent and the only tab stop (the first chip while nothing is picked). Arrow keys, Home and End move the selection. `trailing` sits in the same row outside the arrow key order, for a toggle such as "More". For a compact segmented control use InlinePillToggle.',
      },
    },
    layout: 'centered',
  },
  render: function Render(args: ChipRadioGroupProps<Choice>) {
    const [value, setValue] = useState(args.value)
    return <ChipRadioGroup {...args} value={value} onChange={setValue} />
  },
  title: 'Components/Forms/ChipRadioGroup',
}
export default meta

type Story = StoryObj<typeof meta>

export const Selected: Story = {}

export const NothingSelected: Story = {
  args: { value: null },
}

export const Small: Story = {
  args: { size: 'sm' },
}

export const WithLeading: Story = {
  args: {
    options: OPTIONS.map((option) => ({
      ...option,
      leading: <Icon name='code' width={14} />,
    })),
  },
}

export const WithTrailing: Story = {
  args: {
    trailing: <Chip onClick={() => undefined}>More</Chip>,
  },
}
