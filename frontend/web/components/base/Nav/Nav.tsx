import React, { FC, HTMLAttributes, ReactNode, useId } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import './Nav.scss'

export type NavProps = HTMLAttributes<HTMLElement> & {
  // Names the landmark, e.g. "Environment".
  'aria-label': string
  children: ReactNode
}

// A vertical list of page links, as a nav landmark. Wrap each NavItem in an
// li. Selection lists don't use this: they are a listbox or radiogroup.
const Nav: FC<NavProps> = ({ children, className, ...rest }) => (
  <nav {...rest} className={cn('ds-nav', className)}>
    <ul className='ds-nav__list'>{children}</ul>
  </nav>
)

export type NavGroupProps = HTMLAttributes<HTMLDivElement> & {
  label: ReactNode
  children: ReactNode
}

// A labelled run of items. In a Nav it holds an li list; in a listbox pass
// role='group' and it is named by its label.
export const NavGroup: FC<NavGroupProps> = ({
  children,
  className,
  label,
  ...rest
}) => {
  const id = useId()
  return (
    <div
      aria-labelledby={id}
      {...rest}
      className={cn('ds-nav__group', className)}
    >
      <BodyText
        id={id}
        size='xs'
        weight='semibold'
        muted
        className='ds-nav__group-label'
      >
        {label}
      </BodyText>
      {children}
    </div>
  )
}

export default Nav
