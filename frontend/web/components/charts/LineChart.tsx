import React, { FC } from 'react'
import { AxisDomain } from 'recharts/types/util/types'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart as RawLineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { colorTextSecondary } from 'common/theme/tokens'
import ChartTooltip from './ChartTooltip'
import { ChartDataPoint, ChartSeries } from './types'

type LineChartProps = {
  data: ChartDataPoint[]
  series: ChartSeries[]
  height?: number
  xAxisInterval?: number
  showLegend?: boolean
  verticalGrid?: boolean
  referenceLine?: Threshold
}

const labelsOf = (series: ChartSeries[]): Record<string, string> =>
  Object.fromEntries(
    series.filter((s) => s.label).map((s) => [s.key, s.label as string]),
  )

type Threshold = { value: number; label?: string; colour: string }

const axisDomainFor = (referenceLine?: Threshold): AxisDomain | undefined =>
  referenceLine
    ? [
        0,
        (max: number) => Math.round(Math.max(max, referenceLine.value) * 1.08),
      ]
    : undefined

const thresholdLabelFor = (referenceLine?: Threshold) =>
  referenceLine?.label
    ? {
        fill: referenceLine.colour,
        fontSize: 11,
        position: 'insideTopRight' as const,
        value: referenceLine.label,
      }
    : undefined

const LineChart: FC<LineChartProps> = ({
  data,
  height = 400,
  referenceLine,
  series,
  showLegend = false,
  verticalGrid = true,
  xAxisInterval = 0,
}) => {
  const seriesLabels = labelsOf(series)
  // A total is only meaningful when every line on the chart can be added up.
  const hideTooltipTotal = series.some((s) => s.summable === false)

  return (
    <ResponsiveContainer height={height} width='100%'>
      <RawLineChart data={data}>
        <CartesianGrid
          strokeDasharray='3 5'
          strokeOpacity={0.4}
          vertical={verticalGrid}
        />
        <XAxis
          dataKey='day'
          padding='gap'
          interval={xAxisInterval}
          height={80}
          angle={-90}
          textAnchor='end'
          tick={{ dx: -4, fill: colorTextSecondary, fontSize: 11 }}
          tickLine={false}
          axisLine={{ stroke: colorTextSecondary }}
        />
        <YAxis
          tick={{ fill: colorTextSecondary, fontSize: 11 }}
          axisLine={{ stroke: colorTextSecondary }}
          domain={axisDomainFor(referenceLine)}
          tickFormatter={(value) =>
            value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value
          }
        />
        <Tooltip
          cursor={{ stroke: colorTextSecondary, strokeDasharray: '3 3' }}
          content={
            <ChartTooltip
              seriesLabels={seriesLabels}
              hideTotal={hideTooltipTotal}
            />
          }
        />
        {showLegend && (
          <Legend
            wrapperStyle={{ paddingTop: 16 }}
            formatter={(value) =>
              seriesLabels?.[String(value)] ?? String(value)
            }
          />
        )}
        {referenceLine && (
          <ReferenceLine
            y={referenceLine.value}
            stroke={referenceLine.colour}
            strokeWidth={2}
            label={thresholdLabelFor(referenceLine)}
          />
        )}
        {series.map((line, index) => (
          <Line
            key={line.key}
            type={line.curve ?? 'monotone'}
            dataKey={line.key}
            stroke={line.colour}
            strokeWidth={2}
            strokeDasharray={line.dashed ? '6 6' : undefined}
            dot={line.showDots ? { fill: line.colour, r: 3 } : false}
            // Recharts' default, pinned: a gap in a series must stay a gap.
            connectNulls={false}
            animationBegin={index * 80}
            animationDuration={600}
            animationEasing='ease-out'
          />
        ))}
      </RawLineChart>
    </ResponsiveContainer>
  )
}

LineChart.displayName = 'LineChart'
export default LineChart
