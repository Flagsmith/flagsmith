import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'

import NumberInput, { NumberInputSize } from 'components/base/forms/NumberInput'

const meta: Meta<typeof NumberInput> = {
  component: NumberInput,
  parameters: { layout: 'padded' },
  title: 'Components/Forms/NumberInput',
}
export default meta

type Story = StoryObj<typeof NumberInput>

const Example = ({
  initial = 3,
  max,
  min = 1,
  size,
  suffix,
}: {
  initial?: number
  min?: number
  max?: number
  size?: NumberInputSize
  suffix?: string
}) => {
  const [value, setValue] = useState(initial)
  return (
    <NumberInput
      aria-label='Days to wait'
      value={value}
      onChange={setValue}
      min={min}
      max={max}
      size={size}
      suffix={suffix}
    />
  )
}

export const Default: Story = { render: () => <Example /> }

export const Small: Story = { render: () => <Example size='small' /> }

export const WithSuffix: Story = {
  render: () => <Example initial={10} max={100} suffix='%' />,
}

export const AtMinimum: Story = {
  render: () => <Example initial={1} />,
}

export const AtMaximum: Story = {
  render: () => <Example initial={100} max={100} suffix='%' />,
}
