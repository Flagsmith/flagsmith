import { FC, useMemo } from 'react'
import { LineChart, buildChartColorMap } from 'components/charts'
import ContentCard from 'components/base/grid/ContentCard'
import { xAxisIntervalFor } from 'components/pages/usage/components/UsageOverTime/utils'
import { MetricStatsDay } from 'common/types/responses'
import { ValueSeries, buildValueChartData } from './derive'

type MetricValueCardProps = {
  daily: MetricStatsDay[]
  valueSeries: ValueSeries
}

const MetricValueCard: FC<MetricValueCardProps> = ({ daily, valueSeries }) => {
  const data = useMemo(
    () => buildValueChartData(daily, valueSeries.key),
    [daily, valueSeries.key],
  )

  return (
    <ContentCard className='mb-4' title='Value per day'>
      <LineChart
        data={data}
        height={320}
        series={[
          {
            colour: buildChartColorMap([valueSeries.key])[valueSeries.key],
            key: valueSeries.key,
            label: valueSeries.label,
            showDots: true,
            summable: false,
          },
        ]}
        verticalGrid={false}
        xAxisInterval={xAxisIntervalFor(daily.length)}
      />
    </ContentCard>
  )
}

export default MetricValueCard
