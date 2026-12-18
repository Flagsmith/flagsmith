import { FC } from 'react'
import ContentCard from 'components/base/grid/ContentCard'
import Skeleton from 'components/Skeleton'
import StatCard from 'components/experiments/results/StatCard'

const STAT_LABELS = ['Events', 'Unique identities', 'Last event']

const MetricStatsSkeleton: FC = () => (
  <div aria-hidden>
    <div className='row g-3 mb-4'>
      {STAT_LABELS.map((label) => (
        <div className='col-md-4' key={label}>
          <StatCard className='h-100' label={label} loading />
        </div>
      ))}
    </div>
    <ContentCard className='mb-4' title='Daily events'>
      <Skeleton width='100%' height={400} />
    </ContentCard>
  </div>
)

MetricStatsSkeleton.displayName = 'MetricStatsSkeleton'
export default MetricStatsSkeleton
