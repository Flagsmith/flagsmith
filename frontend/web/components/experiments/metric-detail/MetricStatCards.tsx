import { FC } from 'react'
import { MetricStatsTotals } from 'common/types/responses'
import StatCard from 'components/experiments/results/StatCard'
import { formatLastEvent } from './derive'

type MetricStatCardsProps = {
  totals: MetricStatsTotals
}

const MetricStatCards: FC<MetricStatCardsProps> = ({ totals }) => (
  <div className='row g-3 mb-4'>
    <div className='col-md-4'>
      <StatCard
        className='h-100'
        label='Events'
        value={totals.events.toLocaleString()}
      />
    </div>
    <div className='col-md-4'>
      <StatCard
        className='h-100'
        label='Unique identities'
        value={totals.unique_identities.toLocaleString()}
      />
    </div>
    <div className='col-md-4'>
      <StatCard
        className='h-100'
        label='Last event'
        value={formatLastEvent(totals.last_event_at)}
      />
    </div>
  </div>
)

export default MetricStatCards
