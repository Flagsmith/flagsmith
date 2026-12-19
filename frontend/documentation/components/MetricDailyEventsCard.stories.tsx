import moment from 'moment'
import type { Meta, StoryObj } from 'storybook'
import EmptyState from 'components/EmptyState'
import MetricDailyEventsCard from 'components/experiments/metric-detail/MetricDailyEventsCard'
import { MetricStatsDay } from 'common/types/responses'

const meta: Meta<typeof MetricDailyEventsCard> = {
  args: {
    days: 30,
    emptyState: (
      <EmptyState
        description='Send purchase events with trackEvent from your SDK to see data here.'
        icon='bar-chart'
        title='No events in the last 30 days'
      />
    ),
  },
  component: MetricDailyEventsCard,
  parameters: { layout: 'padded' },
  title: 'Pages/Metric Detail/Components/MetricDailyEventsCard',
}
export default meta

type Story = StoryObj<typeof MetricDailyEventsCard>

const TODAY = moment.utc('2026-12-18T00:00:00Z')

const DAY_WEIGHTS = [1.08, 1.12, 1.05, 1.1, 0.98, 0.62, 0.58]

const daily = (days: number, perDay: number): MetricStatsDay[] =>
  Array.from({ length: days }).map((_, index) => {
    const events = Math.round(perDay * DAY_WEIGHTS[index % DAY_WEIGHTS.length])
    return {
      day: TODAY.clone()
        .subtract(days - 1 - index, 'days')
        .format('YYYY-MM-DD'),
      events,
      identified_events: Math.round(events * 0.88),
      unique_identities: Math.round(events * 0.2),
      value_mean: 40,
      value_sum: events * 40,
    }
  })

const total = (rows: MetricStatsDay[]) =>
  rows.reduce((sum, row) => sum + row.events, 0)

const lastWeek = daily(7, 1600)
const lastMonth = daily(30, 1600)
const lastQuarter = daily(90, 1600)

export const LastSevenDays: Story = {
  args: { daily: lastWeek, days: 7, totalEvents: total(lastWeek) },
}

export const LastThirtyDays: Story = {
  args: { daily: lastMonth, totalEvents: total(lastMonth) },
}

export const LastNinetyDays: Story = {
  args: { daily: lastQuarter, days: 90, totalEvents: total(lastQuarter) },
}

export const NoEventsRecorded: Story = {
  args: { daily: daily(30, 0), totalEvents: 0 },
}
