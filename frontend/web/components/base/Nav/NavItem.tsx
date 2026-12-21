import React, { ButtonHTMLAttributes, FC, ReactNode, Ref } from 'react'
import { NavLink, NavLinkProps } from 'react-router-dom'
import Icon, { IconName } from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import './Nav.scss'
import {
  NAV_ITEM_ACTIVE_CLASS,
  NavItemSize,
  getNavItemClassName,
} from './navItemClassName'

// Sizes. default: 40px, taller with a description. compact: 36px, for long
// lists and the sidebar.
export type { NavItemSize }

type NavItemOwnProps = {
  // A DS icon at 20px, tinted with the item's state.
  icon?: IconName
  // Anything else at the start, such as a brand logo, drawn as is.
  leading?: ReactNode
  children: ReactNode
  description?: ReactNode
  size?: NavItemSize
  disabled?: boolean
  className?: string
}

// A page link: the router decides when it's active and sets aria-current.
export type NavItemLinkProps = NavItemOwnProps &
  Omit<NavLinkProps, 'children' | 'className' | 'to' | 'activeClassName'> & {
    to: string
    active?: never
  }

// An item of a selection list or an action. The parent supplies the role,
// aria-selected or aria-checked, tabIndex and key handling.
export type NavItemButtonProps = NavItemOwnProps &
  Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'className'> & {
    to?: undefined
    active?: boolean
    ref?: Ref<HTMLButtonElement>
  }

export type NavItemProps = NavItemLinkProps | NavItemButtonProps

const NavItemContent: FC<NavItemOwnProps> = ({
  children,
  description,
  icon,
  leading,
}) => (
  <>
    {icon ? (
      <span className='ds-nav-item__leading ds-nav-item__icon' aria-hidden>
        <Icon name={icon} width={20} />
      </span>
    ) : (
      leading && (
        <span className='ds-nav-item__leading' aria-hidden>
          {leading}
        </span>
      )
    )}
    <span className='ds-nav-item__text d-flex flex-column'>
      <BodyText inline className='ds-nav-item__label'>
        {children}
      </BodyText>
      {description && (
        <BodyText inline size='sm' muted>
          {description}
        </BodyText>
      )}
    </span>
  </>
)

const NavItem: FC<NavItemProps> = (props) => {
  const { className, description, disabled, icon, leading, size } = props
  const classes = (active?: boolean) =>
    getNavItemClassName({ active, className, disabled, size })
  const content = (
    <NavItemContent description={description} icon={icon} leading={leading}>
      {props.children}
    </NavItemContent>
  )

  if (props.to !== undefined) {
    const {
      active: _active,
      children: _children,
      className: _className,
      description: _description,
      disabled: _disabled,
      icon: _icon,
      leading: _leading,
      size: _size,
      ...linkProps
    } = props
    return (
      <NavLink
        {...linkProps}
        className={classes()}
        activeClassName={NAV_ITEM_ACTIVE_CLASS}
        aria-disabled={disabled || undefined}
        tabIndex={disabled ? -1 : linkProps.tabIndex}
        onClick={(e) => {
          if (disabled) {
            e.preventDefault()
            return
          }
          linkProps.onClick?.(e)
        }}
      >
        {content}
      </NavLink>
    )
  }

  const {
    active,
    children: _children,
    className: _className,
    description: _description,
    icon: _icon,
    leading: _leading,
    size: _size,
    to: _to,
    ...buttonProps
  } = props
  return (
    <button type='button' {...buttonProps} className={classes(active)}>
      {content}
    </button>
  )
}

export default NavItem
