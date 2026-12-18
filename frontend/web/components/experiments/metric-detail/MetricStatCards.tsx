import { FC } from 'react'
import { MetricStatsTotals } from 'common/types/responses'
import StatCard from 'components/experiments/results/StatCard'
import { formatLastEvent } from './derive'

type MetricStatCardsProps = {
  totals: MetricStatsTotals
}

const MetricStatCards: FC<MetricStatCardsProps> = ({ totals }) => (
  <div className='metrics-grid gap-3 mb-4'>
    <StatCard label='Events' value={totals.events.toLocaleString()} />
    <StatCard
      label='Unique identities'
      value={totals.unique_identities.toLocaleString()}
    />
    <StatCard
      label='Last event'
      value={formatLastEvent(totals.last_event_at)}
    />
  </div>
)

export default MetricStatCards
