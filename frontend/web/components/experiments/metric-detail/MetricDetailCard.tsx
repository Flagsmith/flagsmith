import { FC, ReactNode } from 'react'
import cn from 'classnames'

type MetricDetailCardProps = {
  title: string
  summary?: ReactNode
  className?: string
  children: ReactNode
}

const MetricDetailCard: FC<MetricDetailCardProps> = ({
  children,
  className,
  summary,
  title,
}) => (
  <div
    className={cn(
      'p-4 border border-default rounded-lg bg-surface-default',
      className,
    )}
  >
    <div className='d-flex align-items-baseline justify-content-between gap-3 mb-3'>
      <strong>{title}</strong>
      {summary && (
        <span className='fs-captionSmall text-secondary'>{summary}</span>
      )}
    </div>
    {children}
  </div>
)

export default MetricDetailCard
