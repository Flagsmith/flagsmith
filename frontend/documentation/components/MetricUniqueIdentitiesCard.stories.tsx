import moment from 'moment'
import type { Meta, StoryObj } from 'storybook'
import MetricUniqueIdentitiesCard from 'components/experiments/metric-detail/MetricUniqueIdentitiesCard'
import { MetricStatsDay } from 'common/types/responses'

const meta: Meta<typeof MetricUniqueIdentitiesCard> = {
  args: { days: 30 },
  component: MetricUniqueIdentitiesCard,
  parameters: { layout: 'padded' },
  title: 'Pages/Metric Detail/Components/MetricUniqueIdentitiesCard',
}
export default meta

type Story = StoryObj<typeof MetricUniqueIdentitiesCard>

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

export const LastSevenDays: Story = {
  args: { daily: daily(7, 1600), days: 7, uniqueIdentities: 1450 },
}

export const LastThirtyDays: Story = {
  args: { daily: daily(30, 1600), uniqueIdentities: 4820 },
}

export const LastNinetyDays: Story = {
  args: { daily: daily(90, 1600), days: 90, uniqueIdentities: 9874 },
}
