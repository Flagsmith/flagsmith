import React, { FC } from 'react'
import cn from 'classnames'
import { clampProgress, getFilledSegments, toPercent } from './progressValue'
import './ProgressBar.scss'

export type ProgressBarSize = 'sm' | 'md'

export type ProgressBarProps = {
  // Between 0 and 1
  value: number
  // Draws this many equal segments, filled up to the value
  segments?: number
  // Accessible name; required unless the bar is decorative
  label?: string
  // Purely illustrative: hidden from assistive technology
  decorative?: boolean
  // sm is 4px tall, md is 8px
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
  const classes = cn('ds-progress-bar', `ds-progress-bar--${size}`, className)

  if (!segments) {
    // The native element draws the fill from its value, so no width has to
    // be set from script. It carries the progressbar role itself.
    return (
      <progress
        className={classes}
        value={clampProgress(value)}
        max={1}
        aria-label={decorative ? undefined : label}
        aria-hidden={decorative || undefined}
      />
    )
  }

  const filled = getFilledSegments(value, segments)
  return (
    <span
      className={cn(classes, 'ds-progress-bar--segmented d-flex gap-1')}
      role={decorative ? undefined : 'progressbar'}
      aria-label={decorative ? undefined : label}
      aria-valuenow={decorative ? undefined : toPercent(value)}
      aria-valuemin={decorative ? undefined : 0}
      aria-valuemax={decorative ? undefined : 100}
      aria-hidden={decorative || undefined}
    >
      {Array.from({ length: segments }, (_, index) => (
        <span
          key={index}
          className={cn('ds-progress-bar__segment flex-fill', {
            'ds-progress-bar__segment--filled': index < filled,
          })}
        />
      ))}
    </span>
  )
}

ProgressBar.displayName = 'ProgressBar'
export default ProgressBar
