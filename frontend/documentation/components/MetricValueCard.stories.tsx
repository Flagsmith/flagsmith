import moment from 'moment'
import type { Meta, StoryObj } from 'storybook'
import MetricValueCard from 'components/experiments/metric-detail/MetricValueCard'
import { MetricStatsDay } from 'common/types/responses'

const meta: Meta<typeof MetricValueCard> = {
  args: { days: 30 },
  component: MetricValueCard,
  parameters: { layout: 'padded' },
  title: 'Pages/Metric Detail/Components/MetricValueCard',
}
export default meta

type Story = StoryObj<typeof MetricValueCard>

const TODAY = moment.utc('2026-12-18T00:00:00Z')

const daily = (days: number, activeEvery = 1): MetricStatsDay[] =>
  Array.from({ length: days }).map((_, index) => {
    const isActive = index % activeEvery === 0
    const events = isActive ? 120 + (index % 7) * 15 : 0
    return {
      day: TODAY.clone()
        .subtract(days - 1 - index, 'days')
        .format('YYYY-MM-DD'),
      events,
      identified_events: events,
      unique_identities: Math.round(events * 0.3),
      value_mean: isActive ? 38 + (index % 5) * 2.5 : null,
      value_sum: isActive ? events * (38 + (index % 5) * 2.5) : 0,
    }
  })

export const SumOfValue: Story = {
  args: {
    daily: daily(30),
    valueSeries: { key: 'value_sum', label: 'Sum of value', showDots: false },
  },
}

export const MeanValue: Story = {
  args: {
    daily: daily(30),
    valueSeries: { key: 'value_mean', label: 'Mean value', showDots: true },
  },
}

export const MeanValueOnScatteredDays: Story = {
  args: {
    daily: daily(30, 3),
    valueSeries: { key: 'value_mean', label: 'Mean value', showDots: true },
  },
}
