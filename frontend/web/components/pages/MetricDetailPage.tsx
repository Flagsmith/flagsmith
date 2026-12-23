import { FC, useEffect, useState } from 'react'
import { useHistory, useParams } from 'react-router-dom'
import { useExperimentationEnabled } from 'common/hooks/useExperimentationEnabled'
import {
  useGetMetricQuery,
  useGetMetricStatsQuery,
} from 'common/services/useMetric'
import { MetricStatsDays } from 'common/types/responses'
import Banner from 'components/base/Banner'
import InlinePillToggle from 'components/base/forms/InlinePillToggle'
import EmptyState from 'components/EmptyState'
import AsOfLabel from 'components/experiments/results/AsOfLabel'
import MetricDetailHeader from 'components/experiments/metric-detail/MetricDetailHeader'
import MetricDetailCard from 'components/experiments/metric-detail/MetricDetailCard'
import MetricStatCards from 'components/experiments/metric-detail/MetricStatCards'
import MetricDailyEventsCard from 'components/experiments/metric-detail/MetricDailyEventsCard'
import MetricUniqueIdentitiesCard from 'components/experiments/metric-detail/MetricUniqueIdentitiesCard'
import MetricValueCard from 'components/experiments/metric-detail/MetricValueCard'
import MetricExperimentsCard from 'components/experiments/metric-detail/MetricExperimentsCard'
import MetricSdksCard from 'components/experiments/metric-detail/MetricSdksCard'
import MetricStatsSkeleton from 'components/experiments/metric-detail/MetricStatsSkeleton'
import MetricStatsError from 'components/experiments/metric-detail/MetricStatsError'
import {
  DEFAULT_METRIC_STATS_DAYS,
  METRIC_STATS_DAYS_OPTIONS,
  getMetricStatsErrorCode,
  getValueSeries,
} from 'components/experiments/metric-detail/derive'
import 'components/experiments/metric-detail/metric-detail.scss'
import Loader from 'components/Loader'

const TRACK_EVENTS_DOCS_URL =
  'https://docs.flagsmith.com/experimentation/run-an-experiment#track-conversions'

type MetricDetailParams = {
  projectId: string
  environmentId: string
  metricId: string
}

const MetricDetailPage: FC = () => {
  const { environmentId, metricId, projectId } = useParams<MetricDetailParams>()
  const history = useHistory()
  const numericId = Number(metricId)
  const [days, setDays] = useState<MetricStatsDays>(DEFAULT_METRIC_STATS_DAYS)
  const [refresh, setRefresh] = useState(false)
  const { enabled: hasFeature, isLoading: isLoadingFeature } =
    useExperimentationEnabled()

  const {
    data: metric,
    isError,
    isLoading,
  } = useGetMetricQuery(
    { environmentId, metricId: numericId },
    { skip: !hasFeature },
  )

  const {
    currentData: stats,
    error: statsError,
    isFetching: isFetchingStats,
    refetch: refetchStats,
  } = useGetMetricStatsQuery(
    {
      days,
      environmentId,
      metricId: numericId,
      refresh: refresh || undefined,
    },
    { skip: !hasFeature },
  )

  useEffect(() => {
    if (!isLoadingFeature && !hasFeature) {
      history.replace(
        `/project/${projectId}/environment/${environmentId}/features`,
      )
    }
  }, [isLoadingFeature, hasFeature, environmentId, projectId, history])

  if (!isLoadingFeature && !hasFeature) return null

  if (isLoadingFeature || isLoading) {
    return (
      <div className='app-container container'>
        <div className='text-center py-5'>
          <Loader />
        </div>
      </div>
    )
  }

  if (isError || !metric) {
    return (
      <div className='app-container container'>
        <Banner type='error'>We couldn't load this metric.</Banner>
      </div>
    )
  }

  const environmentPath = `/project/${projectId}/environment/${environmentId}`
  const metricsPath = `${environmentPath}/metrics`
  const settingsUrl = `${environmentPath}/settings?tab=warehouse`
  const valueSeries = getValueSeries(metric.aggregation)
  const hasEvents = !!stats && stats.totals.events > 0
  const hasExperiments = metric.experiments.length > 0

  const handleRetry = () => {
    if (refresh) {
      refetchStats()
    } else {
      setRefresh(true)
    }
  }

  const renderStats = () => {
    if (isFetchingStats && !stats) {
      return <MetricStatsSkeleton />
    }
    if (statsError || !stats) {
      return (
        <MetricDetailCard className='mb-4' title='Daily events'>
          <MetricStatsError
            code={getMetricStatsErrorCode(statsError)}
            onRetry={handleRetry}
            settingsUrl={settingsUrl}
          />
        </MetricDetailCard>
      )
    }
    return (
      <>
        <MetricStatCards totals={stats.totals} />
        <MetricDailyEventsCard
          daily={stats.daily}
          days={days}
          emptyState={
            <EmptyState
              description={
                <>
                  Send <code>{metric.definition.event}</code> events with{' '}
                  <code>trackEvent</code> from your SDK to see data here.
                </>
              }
              docsLabel='How to track events'
              docsUrl={TRACK_EVENTS_DOCS_URL}
              icon='bar-chart'
              title={`No events in the last ${days} days`}
            />
          }
          totalEvents={stats.totals.events}
        />
        {hasEvents && (
          <MetricUniqueIdentitiesCard
            daily={stats.daily}
            days={days}
            uniqueIdentities={stats.totals.unique_identities}
          />
        )}
        {valueSeries && hasEvents && (
          <MetricValueCard
            daily={stats.daily}
            days={days}
            valueSeries={valueSeries}
          />
        )}
      </>
    )
  }

  const experimentsCard = hasExperiments && (
    <MetricExperimentsCard
      experiments={metric.experiments}
      experimentsPath={`${environmentPath}/experiments`}
    />
  )
  const sdksCard = hasEvents && stats && (
    <MetricSdksCard
      days={days}
      sdks={stats.sdks}
      totalEvents={stats.totals.events}
    />
  )

  return (
    <div className='app-container container'>
      <MetricDetailHeader
        environmentId={environmentId}
        metric={metric}
        metricsPath={metricsPath}
      />
      <div className='d-flex justify-content-between align-items-center mb-3'>
        <InlinePillToggle
          onChange={(value) => {
            if (value === `${days}`) return
            setRefresh(false)
            setDays(
              METRIC_STATS_DAYS_OPTIONS.find((d) => `${d}` === value) ??
                DEFAULT_METRIC_STATS_DAYS,
            )
          }}
          options={METRIC_STATS_DAYS_OPTIONS.map((d) => ({
            label: `${d}d`,
            value: `${d}`,
          }))}
          size='small'
          value={`${days}`}
        />
        <AsOfLabel asOf={stats?.as_of ?? null} />
      </div>
      {renderStats()}
      {experimentsCard && sdksCard ? (
        <div className='metric-detail__bottom-row'>
          {experimentsCard}
          {sdksCard}
        </div>
      ) : (
        experimentsCard || sdksCard
      )}
    </div>
  )
}

export default MetricDetailPage
