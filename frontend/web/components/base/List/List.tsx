import { AriaRole, FC, ReactNode, useLayoutEffect } from 'react'
import classNames from 'classnames'
import { moveFocus, setTabStop } from './listFocus'
import { ListRows, ListRowsContext, useListRows } from './listRows'
import './List.scss'

type ListProps = {
  children: ReactNode
  // The phone sheet gets larger rows
  asSheet: boolean
  // Whatever the rows need, e.g. menu, listbox or group
  role?: AriaRole
  'aria-label'?: string
  className?: string
  // Shared with a control outside the list that moves focus into it
  rows?: ListRows
}

const List: FC<ListProps> = ({
  asSheet,
  children,
  className,
  rows: sharedRows,
  ...rest
}) => {
  const ownRows = useListRows()
  const rows = sharedRows ?? ownRows
  // After every render, as rows can change while the list is open. Rows add
  // themselves in their ref, which runs before this
  useLayoutEffect(() => setTabStop(rows))
  return (
    <div
      {...rest}
      className={classNames(
        'ds-list d-flex gap-1 p-1',
        { 'ds-list--sheet': asSheet },
        className,
      )}
      onKeyDown={(e) => moveFocus(e, rows)}
    >
      <ListRowsContext.Provider value={rows}>
        {children}
      </ListRowsContext.Provider>
    </div>
  )
}

export default List
