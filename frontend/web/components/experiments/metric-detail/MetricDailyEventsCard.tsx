import { FC, ReactNode, useMemo } from 'react'
import Format from 'common/utils/format'
import { BarChart, LineChart, xAxisIntervalFor } from 'components/charts'
import { MetricStatsDay, MetricStatsDays } from 'common/types/responses'
import MetricDetailCard from './MetricDetailCard'
import {
  DAILY_EVENTS_COLOURS,
  DAILY_EVENTS_LABELS,
  DAILY_EVENTS_SERIES,
  UNIQUE_IDENTITIES_KEY,
  buildDailyEventsChartData,
  buildUniqueIdentitiesChartData,
} from './derive'

type MetricDailyEventsCardProps = {
  daily: MetricStatsDay[]
  days: MetricStatsDays
  totalEvents: number
  emptyState: ReactNode
}

const MetricDailyEventsCard: FC<MetricDailyEventsCardProps> = ({
  daily,
  days,
  emptyState,
  totalEvents,
}) => {
  const events = useMemo(() => buildDailyEventsChartData(daily), [daily])
  const identities = useMemo(
    () => buildUniqueIdentitiesChartData(daily),
    [daily],
  )
  const xAxisInterval = xAxisIntervalFor(daily.length)

  return (
    <MetricDetailCard
      className='mb-4'
      summary={`${Format.shortenNumber(
        totalEvents,
      )} events · last ${days} days`}
      title='Daily events'
    >
      {totalEvents > 0 ? (
        <>
          <BarChart
            barSize={14}
            colorMap={DAILY_EVENTS_COLOURS}
            data={events}
            series={DAILY_EVENTS_SERIES}
            seriesLabels={DAILY_EVENTS_LABELS}
            showLegend
            verticalGrid={false}
            xAxisInterval={xAxisInterval}
          />
          <LineChart
            data={identities}
            height={320}
            series={[
              {
                colour: DAILY_EVENTS_COLOURS[UNIQUE_IDENTITIES_KEY],
                key: UNIQUE_IDENTITIES_KEY,
                label: DAILY_EVENTS_LABELS[UNIQUE_IDENTITIES_KEY],
                summable: false,
              },
            ]}
            showLegend
            verticalGrid={false}
            xAxisInterval={xAxisInterval}
          />
        </>
      ) : (
        emptyState
      )}
    </MetricDetailCard>
  )
}

export default MetricDailyEventsCard
