import { FC, useMemo } from 'react'
import Format from 'common/utils/format'
import { LineChart, xAxisIntervalFor } from 'components/charts'
import { MetricStatsDay, MetricStatsDays } from 'common/types/responses'
import MetricDetailCard from './MetricDetailCard'
import {
  DAILY_EVENTS_COLOURS,
  DAILY_EVENTS_LABELS,
  UNIQUE_IDENTITIES_KEY,
  buildUniqueIdentitiesChartData,
} from './derive'

type MetricUniqueIdentitiesCardProps = {
  daily: MetricStatsDay[]
  days: MetricStatsDays
  uniqueIdentities: number
}

const MetricUniqueIdentitiesCard: FC<MetricUniqueIdentitiesCardProps> = ({
  daily,
  days,
  uniqueIdentities,
}) => {
  const data = useMemo(() => buildUniqueIdentitiesChartData(daily), [daily])

  return (
    <MetricDetailCard
      className='mb-4'
      summary={`${Format.shortenNumber(
        uniqueIdentities,
      )} unique identities · last ${days} days`}
      title='Unique identities'
    >
      <LineChart
        data={data}
        height={320}
        series={[
          {
            colour: DAILY_EVENTS_COLOURS[UNIQUE_IDENTITIES_KEY],
            curve: 'linear',
            key: UNIQUE_IDENTITIES_KEY,
            label: DAILY_EVENTS_LABELS[UNIQUE_IDENTITIES_KEY],
            summable: false,
          },
        ]}
        showLegend
        verticalGrid={false}
        xAxisInterval={xAxisIntervalFor(daily.length)}
      />
    </MetricDetailCard>
  )
}

export default MetricUniqueIdentitiesCard
