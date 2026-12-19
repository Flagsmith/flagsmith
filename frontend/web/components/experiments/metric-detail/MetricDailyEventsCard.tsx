import { FC, ReactNode, useMemo } from 'react'
import Format from 'common/utils/format'
import { BarChart, xAxisIntervalFor } from 'components/charts'
import { MetricStatsDay, MetricStatsDays } from 'common/types/responses'
import MetricDetailCard from './MetricDetailCard'
import {
  DAILY_EVENTS_COLOURS,
  DAILY_EVENTS_LABELS,
  DAILY_EVENTS_SERIES,
  buildDailyEventsChartData,
  getDailyBarSize,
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

  return (
    <MetricDetailCard
      className='mb-4'
      summary={`${Format.shortenNumber(
        totalEvents,
      )} events · last ${days} days`}
      title='Daily events'
    >
      {totalEvents > 0 ? (
        <BarChart
          barSize={getDailyBarSize(daily.length)}
          colorMap={DAILY_EVENTS_COLOURS}
          data={events}
          series={DAILY_EVENTS_SERIES}
          seriesLabels={DAILY_EVENTS_LABELS}
          showLegend
          verticalGrid={false}
          xAxisInterval={xAxisIntervalFor(daily.length)}
        />
      ) : (
        emptyState
      )}
    </MetricDetailCard>
  )
}

export default MetricDailyEventsCard
