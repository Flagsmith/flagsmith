import moment from 'moment'
import {
  buildDailyEventsChartData,
  buildUniqueIdentitiesChartData,
  buildValueChartData,
  formatEventsPerIdentity,
  formatLastEvent,
  formatSharePct,
  getEventsPerIdentity,
  getMetricStatsErrorCode,
  getPageItems,
  getSdkShares,
  getValueSeries,
} from 'components/experiments/metric-detail/derive'
import {
  MetricAggregation,
  MetricStatsDay,
  MetricStatsTotals,
} from 'common/types/responses'

const day = (over: Partial<MetricStatsDay> = {}): MetricStatsDay => ({
  day: '2026-11-19',
  events: 0,
  identified_events: 0,
  unique_identities: 0,
  value_mean: null,
  value_sum: 0,
  ...over,
})

const totals = (over: Partial<MetricStatsTotals> = {}): MetricStatsTotals => ({
  events: 0,
  identified_events: 0,
  last_event_at: null,
  unique_identities: 0,
  ...over,
})

describe('buildDailyEventsChartData', () => {
  it('splits each day into identified and identityless events', () => {
    const result = buildDailyEventsChartData([
      day({ day: '2026-11-19', events: 1532, identified_events: 1340 }),
      day({ day: '2026-11-20' }),
    ])
    expect(result).toEqual([
      { day: '19 Nov', identified_events: 1340, identityless_events: 192 },
      { day: '20 Nov', identified_events: 0, identityless_events: 0 },
    ])
  })
})

describe('buildUniqueIdentitiesChartData', () => {
  it('maps each day to its unique identities', () => {
    expect(
      buildUniqueIdentitiesChartData([day({ unique_identities: 310 })]),
    ).toEqual([{ day: '19 Nov', unique_identities: 310 }])
  })
})

describe('getValueSeries', () => {
  it.each<[MetricAggregation, ReturnType<typeof getValueSeries>]>([
    ['sum', { key: 'value_sum', label: 'Sum of value' }],
    ['mean', { key: 'value_mean', label: 'Mean value' }],
    ['count', null],
    ['occurrence', null],
  ])('%s → %j', (aggregation, expected) => {
    expect(getValueSeries(aggregation)).toEqual(expected)
  })
})

describe('buildValueChartData', () => {
  it('keeps empty days as gaps for the mean', () => {
    const daily = [
      day({ day: '2026-11-19', value_mean: 40.36 }),
      day({ day: '2026-11-20', value_mean: null }),
    ]
    expect(buildValueChartData(daily, 'value_mean')).toEqual([
      { day: '19 Nov', value_mean: 40.36 },
      { day: '20 Nov', value_mean: null },
    ])
  })
})

describe('getEventsPerIdentity', () => {
  it.each([
    [
      totals({ identified_events: 42427, unique_identities: 9874 }),
      42427 / 9874,
    ],
    [totals({ identified_events: 0, unique_identities: 0 }), null],
  ])('%j → %s', (input, expected) => {
    expect(getEventsPerIdentity(input)).toBe(expected)
  })
})

describe('formatEventsPerIdentity', () => {
  it('rounds to one decimal place', () => {
    expect(formatEventsPerIdentity(42427 / 9874)).toBe('4.3')
  })
})

describe('formatLastEvent', () => {
  it.each([
    [null, '—'],
    [moment().subtract(3, 'minutes').toISOString(), '3 minutes ago'],
  ])('%s → %s', (input, expected) => {
    expect(formatLastEvent(input)).toBe(expected)
  })
})

describe('getSdkShares', () => {
  it('labels each SDK and computes its share of the window total', () => {
    const result = getSdkShares(
      [
        { events: 750, sdk_language: 'js', sdk_version: '10.1.0' },
        { events: 250, sdk_language: 'python', sdk_version: '5.0.0' },
      ],
      1000,
    )
    expect(result).toEqual([
      { key: 'js@10.1.0', label: 'js 10.1.0', share: 0.75 },
      { key: 'python@5.0.0', label: 'python 5.0.0', share: 0.25 },
    ])
  })

  it('labels a missing language as Unknown and omits a missing version', () => {
    const result = getSdkShares(
      [
        { events: 600, sdk_language: null, sdk_version: null },
        { events: 300, sdk_language: 'js', sdk_version: null },
        { events: 50, sdk_language: null, sdk_version: '1.0.0' },
        { events: 50, sdk_language: '', sdk_version: '' },
      ],
      1000,
    )
    expect(result).toEqual([
      { key: 'null@null', label: 'Unknown', share: 0.6 },
      { key: 'js@null', label: 'js', share: 0.3 },
      { key: 'null@1.0.0', label: 'Unknown 1.0.0', share: 0.05 },
      { key: '@', label: 'Unknown', share: 0.05 },
    ])
  })

  it('returns a zero share when the window has no events', () => {
    const [result] = getSdkShares(
      [{ events: 0, sdk_language: 'js', sdk_version: '10.1.0' }],
      0,
    )
    expect(result.share).toBe(0)
  })
})

describe('formatSharePct', () => {
  it('rounds to a whole percentage', () => {
    expect(formatSharePct(0.7099)).toBe('71%')
  })
})

describe('getPageItems', () => {
  it.each([
    [1, [1, 2]],
    [2, [3, 4]],
    [3, [5]],
  ])('page %s → %j', (page, expected) => {
    expect(getPageItems([1, 2, 3, 4, 5], page, 2)).toEqual(expected)
  })
})

describe('getMetricStatsErrorCode', () => {
  it.each([
    [
      { data: { code: 'no_warehouse_connection' }, status: 409 },
      'no_warehouse_connection',
    ],
    [
      { data: { code: 'unsupported_warehouse' }, status: 409 },
      'unsupported_warehouse',
    ],
    [
      { data: { code: 'warehouse_unavailable' }, status: 503 },
      'warehouse_unavailable',
    ],
    [{ data: { detail: 'Not found.' }, status: 404 }, null],
    [{ data: null, status: 500 }, null],
    [undefined, null],
  ])('%j → %s', (error, expected) => {
    expect(getMetricStatsErrorCode(error)).toBe(expected)
  })
})
