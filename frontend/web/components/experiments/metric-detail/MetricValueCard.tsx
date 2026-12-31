import { FC, useMemo } from 'react'
import { LineChart, xAxisIntervalFor } from 'components/charts'
import { colorSurfaceAction } from 'common/theme/tokens'
import { MetricStatsDay, MetricStatsDays } from 'common/types/responses'
import MetricDetailCard from './MetricDetailCard'
import { ValueSeries, buildValueChartData } from './derive'

type MetricValueCardProps = {
  daily: MetricStatsDay[]
  days: MetricStatsDays
  valueSeries: ValueSeries
}

const MetricValueCard: FC<MetricValueCardProps> = ({
  daily,
  days,
  valueSeries,
}) => {
  const data = useMemo(
    () => buildValueChartData(daily, valueSeries.key),
    [daily, valueSeries.key],
  )

  return (
    <MetricDetailCard
      className='mb-4'
      summary={`${valueSeries.label} · last ${days} days`}
      title='Value per day'
    >
      <LineChart
        data={data}
        height={320}
        series={[
          {
            colour: colorSurfaceAction,
            curve: 'linear',
            key: valueSeries.key,
            label: valueSeries.label,
            showDots: valueSeries.showDots,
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

export default MetricValueCard
