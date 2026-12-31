import moment from 'moment'
import { ChartDataPoint } from 'components/charts'
import { colorSurfaceAction, colorTextSecondary } from 'common/theme/tokens'
import {
  MetricAggregation,
  MetricStatsDay,
  MetricStatsDays,
  MetricStatsErrorCode,
  MetricStatsSdk,
} from 'common/types/responses'
import { RequestError } from 'common/utils/requestError'

export const METRIC_STATS_DAYS_OPTIONS: MetricStatsDays[] = [7, 30, 90]

export const DEFAULT_METRIC_STATS_DAYS: MetricStatsDays = 30

export const IDENTIFIED_EVENTS_KEY = 'identified_events'
export const IDENTITYLESS_EVENTS_KEY = 'identityless_events'
export const UNIQUE_IDENTITIES_KEY = 'unique_identities'

export const DAILY_EVENTS_SERIES = [
  IDENTIFIED_EVENTS_KEY,
  IDENTITYLESS_EVENTS_KEY,
]

export const DAILY_EVENTS_LABELS: Record<string, string> = {
  [IDENTIFIED_EVENTS_KEY]: 'Identified',
  [IDENTITYLESS_EVENTS_KEY]: 'Identityless',
  [UNIQUE_IDENTITIES_KEY]: 'Unique identities',
}

export const DAILY_EVENTS_COLOURS: Record<string, string> = {
  [IDENTIFIED_EVENTS_KEY]: colorSurfaceAction,
  [IDENTITYLESS_EVENTS_KEY]: colorTextSecondary,
  [UNIQUE_IDENTITIES_KEY]: colorSurfaceAction,
}

const METRIC_STATS_ERROR_CODES: MetricStatsErrorCode[] = [
  'no_warehouse_connection',
  'unsupported_warehouse',
  'warehouse_unavailable',
]

const DAILY_BAR_SIZE = 14
const MAX_DAYS_FOR_FIXED_BAR_SIZE = 31

export const getDailyBarSize = (dayCount: number): number | undefined =>
  dayCount <= MAX_DAYS_FOR_FIXED_BAR_SIZE ? DAILY_BAR_SIZE : undefined

export const formatStatsDay = (day: string): string =>
  moment.utc(day).format('D MMM')

export const buildDailyEventsChartData = (
  daily: MetricStatsDay[],
): ChartDataPoint[] =>
  daily.map((d) => ({
    [IDENTIFIED_EVENTS_KEY]: d.identified_events,
    [IDENTITYLESS_EVENTS_KEY]: d.events - d.identified_events,
    day: formatStatsDay(d.day),
  }))

export const buildUniqueIdentitiesChartData = (
  daily: MetricStatsDay[],
): ChartDataPoint[] =>
  daily.map((d) => ({
    [UNIQUE_IDENTITIES_KEY]: d.unique_identities,
    day: formatStatsDay(d.day),
  }))

export type ValueSeriesKey = 'value_sum' | 'value_mean'

export type ValueSeries = {
  key: ValueSeriesKey
  label: string
  showDots: boolean
}

export const getValueSeries = (
  aggregation: MetricAggregation,
): ValueSeries | null => {
  if (aggregation === 'sum') {
    return { key: 'value_sum', label: 'Sum of value', showDots: false }
  }
  if (aggregation === 'mean') {
    return { key: 'value_mean', label: 'Mean value', showDots: true }
  }
  return null
}

export const buildValueChartData = (
  daily: MetricStatsDay[],
  key: ValueSeriesKey,
): ChartDataPoint[] =>
  daily.map((d) => ({ day: formatStatsDay(d.day), [key]: d[key] }))

export const formatLastEvent = (lastEventAt: string | null): string =>
  lastEventAt ? moment(lastEventAt).fromNow() : '—'

export type SdkShare = {
  key: string
  label: string
  events: number
  share: number
}

export const getSdkShares = (
  sdks: MetricStatsSdk[],
  totalEvents: number,
): SdkShare[] =>
  sdks.map((sdk) => ({
    events: sdk.events,
    key: `${sdk.sdk_language}@${sdk.sdk_version}`,
    label: [sdk.sdk_language || 'Unknown', sdk.sdk_version]
      .filter(Boolean)
      .join(' '),
    share: totalEvents > 0 ? sdk.events / totalEvents : 0,
  }))

export const formatSharePct = (share: number): string =>
  `${Math.round(share * 100)}%`

export const getPageItems = <T>(
  items: T[],
  page: number,
  pageSize: number,
): T[] => items.slice((page - 1) * pageSize, page * pageSize)

const hasCode = (data: unknown): data is { code: unknown } =>
  typeof data === 'object' && data !== null && 'code' in data

export const getMetricStatsErrorCode = (
  error: RequestError,
): MetricStatsErrorCode | null => {
  if (!error || !('data' in error) || !hasCode(error.data)) return null
  const { code } = error.data
  return METRIC_STATS_ERROR_CODES.find((c) => c === code) ?? null
}
