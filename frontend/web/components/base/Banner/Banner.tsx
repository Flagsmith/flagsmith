import React, { FC, ReactNode } from 'react'
import cn from 'classnames'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  IconComponent,
  InformationIcon,
} from 'components/icons'
import './Banner.scss'

export type BannerType = 'info' | 'success' | 'warning' | 'error'

// One icon per type from the DS icon library.
const ICONS: Record<BannerType, IconComponent> = {
  error: AlertTriangleIcon,
  info: InformationIcon,
  success: CheckCircleIcon,
  warning: AlertTriangleIcon,
}

const ICON_COLOURS: Record<BannerType, string> = {
  error: 'var(--color-icon-danger)',
  info: 'var(--color-icon-info)',
  success: 'var(--color-icon-success)',
  warning: 'var(--color-icon-warning)',
}

export type BannerProps = {
  type?: BannerType
  // Shown in the type's colour. Omit for a single line of body text.
  title?: ReactNode
  children: ReactNode
  // Sits at the end of the row, for an action or a dismiss control.
  action?: ReactNode
  className?: string
}

const Banner: FC<BannerProps> = ({
  action,
  children,
  className,
  title,
  type = 'info',
}) => (
  <div
    // An error is announced as soon as it lands; the rest wait their turn.
    role={type === 'error' ? 'alert' : 'status'}
    className={cn('ds-banner', `ds-banner--${type}`, className)}
  >
    {React.createElement(ICONS[type], {
      className: 'ds-banner__icon',
      fill: ICON_COLOURS[type],
      width: 24,
    })}
    <div className='ds-banner__text'>
      {!!title && <div className='ds-banner__title'>{title}</div>}
      <div className='ds-banner__body'>{children}</div>
    </div>
    {!!action && <div className='ds-banner__action'>{action}</div>}
  </div>
)

export default Banner
