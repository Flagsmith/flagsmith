import { FC, useMemo } from 'react'
import { BarChart, LineChart } from 'components/charts'
import ContentCard from 'components/base/grid/ContentCard'
import { xAxisIntervalFor } from 'components/pages/usage/components/UsageOverTime/utils'
import { MetricStatsDay } from 'common/types/responses'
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
}

const MetricDailyEventsCard: FC<MetricDailyEventsCardProps> = ({ daily }) => {
  const events = useMemo(() => buildDailyEventsChartData(daily), [daily])
  const identities = useMemo(
    () => buildUniqueIdentitiesChartData(daily),
    [daily],
  )
  const xAxisInterval = xAxisIntervalFor(daily.length)

  return (
    <ContentCard className='mb-4' title='Daily events'>
      <BarChart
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
        height={240}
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
    </ContentCard>
  )
}

export default MetricDailyEventsCard
