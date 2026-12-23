import cn from 'classnames'

export type NavItemSize = 'default' | 'compact'

export const NAV_ITEM_ACTIVE_CLASS = 'ds-nav-item--active'

type NavItemClassNameArgs = {
  size?: NavItemSize
  active?: boolean
  disabled?: boolean
  className?: string
}

export const getNavItemClassName = ({
  active,
  className,
  disabled,
  size = 'default',
}: NavItemClassNameArgs): string =>
  cn(
    'ds-nav-item',
    `ds-nav-item--${size}`,
    { [NAV_ITEM_ACTIVE_CLASS]: active, 'ds-nav-item--disabled': disabled },
    className,
  )
