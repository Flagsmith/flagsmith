import { FC, ReactNode, useLayoutEffect, useRef } from 'react'
import classNames from 'classnames'
import { moveFocus, setTabStop } from './listFocus'
import './List.scss'

type ListProps = {
  children: ReactNode
  // The phone sheet gets larger rows
  asSheet: boolean
  // On desktop the popover panel has this role; the sheet holds a list with it
  sheetRole: 'menu' | 'listbox'
  // When the panel holds more than this list, the list takes the role on desktop too
  ownsRole?: boolean
  'aria-label': string
  className?: string
}

const List: FC<ListProps> = ({
  'aria-label': ariaLabel,
  asSheet,
  children,
  className,
  ownsRole = false,
  sheetRole,
}) => {
  const ref = useRef<HTMLDivElement>(null)
  // After every render, as rows can change while the list is open
  useLayoutEffect(() => setTabStop(ref.current))
  const hasRole = asSheet || ownsRole
  return (
    <div
      ref={ref}
      role={hasRole ? sheetRole : undefined}
      aria-label={hasRole ? ariaLabel : undefined}
      className={classNames(
        'ds-list d-flex gap-1 p-1',
        { 'ds-list--sheet': asSheet },
        className,
      )}
      onKeyDown={moveFocus}
    >
      {children}
    </div>
  )
}

export default List
