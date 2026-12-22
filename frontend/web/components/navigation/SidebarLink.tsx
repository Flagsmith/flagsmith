import React, { FC, ReactNode } from 'react'
import { NavLinkProps } from 'react-router-dom'
import { IconComponent } from 'components/icons'
import { DropdownMenuLink } from 'components/base/DropdownMenu'
import { NavItem } from 'components/base/Nav'
import { useIsInOverflowMenu } from './OverflowNav'

type SidebarLinkType = Omit<Partial<NavLinkProps>, 'className'> & {
  className?: string
  icon?: IconComponent
  children?: ReactNode
  to?: string
  active?: boolean
  onClick?: () => void
}

// A sidebar entry: a page link when it has a `to`, otherwise an action whose
// active state the caller owns. Inside the overflow menu it becomes a menu link.
const SidebarLink: FC<SidebarLinkType> = ({
  active,
  children,
  className,
  icon,
  id,
  onClick,
  to,
  ...rest
}) => {
  const inMenu = useIsInOverflowMenu()
  if (inMenu && to) {
    return (
      <DropdownMenuLink {...rest} id={id} onClick={onClick} to={to} exact>
        {!!icon && React.createElement(icon, { width: 18 })}
        {children}
      </DropdownMenuLink>
    )
  }
  if (to) {
    return (
      <NavItem
        {...rest}
        id={id}
        onClick={onClick}
        to={to}
        exact
        icon={icon}
        size='default'
        className={className}
      >
        {children}
      </NavItem>
    )
  }
  return (
    <NavItem
      id={id}
      onClick={onClick}
      active={active}
      icon={icon}
      size='default'
      className={className}
    >
      {children}
    </NavItem>
  )
}

export default SidebarLink
