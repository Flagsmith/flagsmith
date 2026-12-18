import { FC } from 'react'
import Skeleton from 'components/Skeleton'
import StatCard from 'components/experiments/results/StatCard'
import MetricDetailCard from './MetricDetailCard'

const STAT_LABELS = ['Events', 'Unique identities', 'Last event']

const MetricStatsSkeleton: FC = () => (
  <div aria-hidden>
    <div className='metrics-grid gap-3 mb-4'>
      {STAT_LABELS.map((label) => (
        <StatCard key={label} label={label} loading />
      ))}
    </div>
    <MetricDetailCard className='mb-4' title='Daily events'>
      <Skeleton width='100%' height={400} />
    </MetricDetailCard>
  </div>
)

MetricStatsSkeleton.displayName = 'MetricStatsSkeleton'
export default MetricStatsSkeleton
