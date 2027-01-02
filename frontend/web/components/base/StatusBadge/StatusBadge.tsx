import { FC, ReactNode } from 'react'
import cn from 'classnames'
import './StatusBadge.scss'

export type StatusBadgeTone =
  | 'neutral'
  | 'info'
  | 'success'
  | 'warning'
  | 'danger'

export type StatusBadgeProps = {
  tone: StatusBadgeTone
  children: ReactNode
  className?: string
}

// The state of something (running, paused, scheduled). A pill with a dot and
// no border, so it never reads as a tag, which is a bordered Chip.
const StatusBadge: FC<StatusBadgeProps> = ({ children, className, tone }) => (
  <span
    className={cn('ds-status-badge', `ds-status-badge--${tone}`, className)}
  >
    <span className='ds-status-badge__dot' aria-hidden />
    {children}
  </span>
)

export default StatusBadge
