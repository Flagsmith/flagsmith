import React, { useState } from 'react'
import type { Meta, StoryObj } from 'storybook'
import { screen, userEvent, within } from 'storybook/test'

import Select, { SelectOption } from 'components/base/select/Select'

const meta: Meta<typeof Select> = {
  component: Select,
  // The field fills its container, so stories give it one
  decorators: [
    (Story) => (
      <div className='col-12 col-md-4'>
        <Story />
      </div>
    ),
  ],
  parameters: {
    docs: { story: { height: '320px' } },
    layout: 'padded',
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
    <Select
      aria-label='Period'
      options={PERIODS}
      value={value}
      onChange={setValue}
      placeholder='Select a period'
    />
  )
}

const openSelect = async (canvasElement: HTMLElement, name: RegExp) => {
  await userEvent.click(within(canvasElement).getByRole('combobox', { name }))
  // Every open panel has a status line, even with no options
  await screen.findByRole('status')
}

export const Default: Story = {
  render: () => <PeriodSelect initial='current' />,
}

export const Placeholder: Story = {
  render: () => <PeriodSelect initial={null} />,
}

export const Disabled: Story = {
  render: () => (
    <Select
      aria-label='Period'
      disabled
      options={PERIODS}
      value='current'
      onChange={() => undefined}
    />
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
    <Select
      aria-label='Environment'
      options={ENVIRONMENTS}
      value='prod'
      onChange={() => undefined}
    />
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

const TIMEZONES: SelectOption<string>[] = [
  'Africa/Lagos',
  'America/New_York',
  'America/Sao_Paulo',
  'Asia/Kolkata',
  'Asia/Tokyo',
  'Australia/Sydney',
  'Europe/Berlin',
  'Europe/Lisbon',
  'Europe/London',
  'Pacific/Auckland',
].map((zone) => ({ label: zone, value: zone }))

const TimezoneSelect = () => {
  const [value, setValue] = useState<string | null>('Europe/London')
  return (
    <Select
      aria-label='Timezone'
      options={TIMEZONES}
      value={value}
      onChange={setValue}
      searchable
    />
  )
}

const searchFor = async (canvasElement: HTMLElement, text: string) => {
  await userEvent.click(
    within(canvasElement).getByRole('combobox', { name: /Timezone/ }),
  )
  await userEvent.type(await screen.findByRole('searchbox'), text)
}

// Long lists get a field that filters the options
export const Searchable: Story = {
  parameters: { chromatic: { delay: 300 } },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    searchFor(canvasElement, 'europe'),
  render: () => <TimezoneSelect />,
}

export const SearchWithNoResults: Story = {
  parameters: { chromatic: { delay: 300 } },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    searchFor(canvasElement, 'mars'),
  render: () => <TimezoneSelect />,
}

const ClearablePeriodSelect = () => {
  const [value, setValue] = useState<string | null>('previous')
  return (
    <Select
      aria-label='Period'
      clearable
      options={PERIODS}
      value={value}
      onChange={setValue}
      placeholder='Any period'
    />
  )
}

// A clear button empties the field and hands back null
export const Clearable: Story = {
  render: () => <ClearablePeriodSelect />,
}

// While options are fetched
export const Loading: Story = {
  parameters: { chromatic: { delay: 300 } },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    openSelect(canvasElement, /Project/),
  render: () => (
    <Select
      aria-label='Project'
      isLoading
      options={[]}
      onChange={() => undefined}
      placeholder='Select a project'
    />
  ),
}

export const Empty: Story = {
  parameters: { chromatic: { delay: 300 } },
  play: ({ canvasElement }: { canvasElement: HTMLElement }) =>
    openSelect(canvasElement, /Project/),
  render: () => (
    <Select
      aria-label='Project'
      emptyMessage='No projects yet'
      options={[]}
      onChange={() => undefined}
      placeholder='Select a project'
    />
  ),
}
