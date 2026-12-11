import { FC, ReactNode } from 'react'
import { enterList } from './listFocus'
import { ListScopeContext, useNewListRows } from './listRows'

type ListScopeProps = {
  children: ReactNode
  className?: string
}

// Holds a List and the controls around it, such as a search field: Arrow Down
// or Up from any of them moves focus into the list
const ListScope: FC<ListScopeProps> = ({ children, className }) => {
  const rows = useNewListRows()
  return (
    <div
      className={className}
      onKeyDown={(e) => {
        // The List moves between its own rows
        if (e.target instanceof HTMLElement && rows.has(e.target)) return
        enterList(e, rows)
      }}
    >
      <ListScopeContext.Provider value={rows}>
        {children}
      </ListScopeContext.Provider>
    </div>
  )
}

export default ListScope
