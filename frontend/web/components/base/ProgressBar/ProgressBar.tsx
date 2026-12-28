import { FC } from 'react'
import cn from 'classnames'
import {
  clampProgress,
  getFilledSegments,
  toPercent,
  toSegmentCount,
} from './progressValue'
import './ProgressBar.scss'

export type ProgressBarSize = 'sm' | 'md'

type ProgressBarLabel =
  | { label: string; decorative?: false }
  | { decorative: true; label?: never }

export type ProgressBarProps = ProgressBarLabel & {
  // Between 0 and 1
  value: number
  segments?: number
  size?: ProgressBarSize
  className?: string
}

const ProgressBar: FC<ProgressBarProps> = ({
  className,
  decorative = false,
  label,
  segments,
  size = 'md',
  value,
}) => {
  const sizeClass = `ds-progress-bar--${size}`
  const count = toSegmentCount(segments)

  if (!count) {
    // A native <progress> carries its own role and fill.
    return (
      <progress
        className={cn(
          'ds-progress-bar d-block w-100 border-0 rounded-full overflow-hidden',
          sizeClass,
          className,
        )}
        value={clampProgress(value)}
        max={1}
        aria-label={decorative ? undefined : label}
        aria-hidden={decorative || undefined}
      />
    )
  }

  const filled = getFilledSegments(value, count)
  return (
    <span
      className={cn('d-flex gap-1 w-100', sizeClass, className)}
      role={decorative ? undefined : 'progressbar'}
      aria-label={decorative ? undefined : label}
      aria-valuenow={decorative ? undefined : toPercent(value)}
      aria-valuemin={decorative ? undefined : 0}
      aria-valuemax={decorative ? undefined : 100}
      aria-hidden={decorative || undefined}
    >
      {Array.from({ length: count }, (_, index) => (
        <span
          key={index}
          className={cn(
            'flex-fill h-100 rounded-full',
            index < filled
              ? 'bg-surface-action'
              : 'ds-progress-bar__segment--empty',
          )}
        />
      ))}
    </span>
  )
}

export default ProgressBar
