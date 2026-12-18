import { FC } from 'react'
import { MetricStatsTotals } from 'common/types/responses'
import StatCard from 'components/experiments/results/StatCard'
import {
  formatEventsPerIdentity,
  formatLastEvent,
  getEventsPerIdentity,
} from './derive'

type MetricStatCardsProps = {
  totals: MetricStatsTotals
}

const MetricStatCards: FC<MetricStatCardsProps> = ({ totals }) => {
  const eventsPerIdentity = getEventsPerIdentity(totals)
  return (
    <div className='row g-3 mb-4'>
      <div className='col-md-4'>
        <StatCard label='Events' value={totals.events.toLocaleString()} />
      </div>
      <div className='col-md-4'>
        <StatCard
          label='Unique identities'
          value={
            <>
              {totals.unique_identities.toLocaleString()}
              {eventsPerIdentity !== null && (
                <div className='text-secondary fs-caption fw-normal'>
                  {formatEventsPerIdentity(eventsPerIdentity)} events / identity
                </div>
              )}
            </>
          }
        />
      </div>
      <div className='col-md-4'>
        <StatCard
          label='Last event'
          value={formatLastEvent(totals.last_event_at)}
        />
      </div>
    </div>
  )
}

export default MetricStatCards
