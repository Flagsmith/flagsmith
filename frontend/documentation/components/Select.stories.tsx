import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'
import { screen, userEvent, within } from 'storybook/test'

import Select, { SelectOption } from 'components/base/select/Select'

const meta: Meta<typeof Select> = {
  component: Select,
  parameters: {
    docs: { story: { height: '320px' } },
    layout: 'centered',
  },
  title: 'Components/Forms/Select',
}
export default meta

type Story = StoryObj<typeof Select>

const PERIODS: SelectOption<string>[] = [
  { label: 'Current billing period', value: 'current' },
  { label: 'Previous billing period', value: 'previous' },
  { label: 'Last 90 days', value: '90_day_period' },
]

const ENVIRONMENTS: SelectOption<string>[] = [
  { description: 'Live traffic', label: 'Production', value: 'prod' },
  { label: 'Staging', value: 'staging' },
  {
    description: 'You need the View environment permission',
    disabled: true,
    label: 'Development',
    value: 'dev',
  },
]

const PeriodSelect = ({ initial }: { initial: string | null }) => {
  const [value, setValue] = useState(initial)
  return (
    <div className='docs-field-width'>
      <Select
        aria-label='Period'
        options={PERIODS}
        value={value}
        onChange={setValue}
        placeholder='Select a period'
      />
    </div>
  )
}

const openSelect = async (canvasElement: HTMLElement, name: RegExp) => {
  await userEvent.click(within(canvasElement).getByRole('combobox', { name }))
  await screen.findByRole('listbox')
}

export const Default: Story = {
  render: () => <PeriodSelect initial='current' />,
}

export const Placeholder: Story = {
  render: () => <PeriodSelect initial={null} />,
}

export const Disabled: Story = {
  render: () => (
    <div className='docs-field-width'>
      <Select
        aria-label='Period'
        disabled
        options={PERIODS}
        value='current'
        onChange={() => undefined}
      />
    </div>
  ),
}

export const Open: Story = {
  parameters: { chromatic: { delay: 300 } },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    openSelect(canvasElement, /Period/),
  render: () => <PeriodSelect initial='previous' />,
}

// Descriptions explain an option, and why one is disabled
export const WithDescriptions: Story = {
  parameters: { chromatic: { delay: 300 } },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    openSelect(canvasElement, /Environment/),
  render: () => (
    <div className='docs-field-width'>
      <Select
        aria-label='Environment'
        options={ENVIRONMENTS}
        value='prod'
        onChange={() => undefined}
      />
    </div>
  ),
}

// On phones the options open as a bottom sheet
export const MobileSheet: Story = {
  globals: { viewport: { isRotated: false, value: 'mobile1' } },
  parameters: {
    chromatic: { delay: 300 },
    docs: { story: { height: '420px', inline: false } },
  },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    openSelect(canvasElement, /Period/),
  render: () => <PeriodSelect initial='current' />,
}
