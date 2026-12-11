import { FC, useId } from 'react'
import { NavLink, NavLinkProps } from 'react-router-dom'
import { useCloseDropdownMenu } from './DropdownMenuContext'
import { ListItem, listItemClassName, useListRow } from 'components/base/List'

// The row owns its styling, so it takes no className
const DropdownMenuLink: FC<Omit<NavLinkProps, 'className'>> = ({
  children,
  onClick,
  onKeyDown,
  ...rest
}) => {
  const close = useCloseDropdownMenu()
  const id = useId()
  const rowRef = useListRow()
  return (
    <NavLink
      {...rest}
      ref={rowRef}
      role='menuitem'
      className={listItemClassName()}
      onClick={(e) => {
        onClick?.(e)
        close()
      }}
      // Menu rows answer Space like Enter; a link only answers Enter
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.key === ' ') {
          e.preventDefault()
          e.currentTarget.click()
        }
      }}
    >
      <ListItem id={id}>{children}</ListItem>
    </NavLink>
  )
}

export default DropdownMenuLink
