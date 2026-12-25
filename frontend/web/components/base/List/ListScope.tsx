import { FC, ReactNode } from 'react'
import { enterList } from './listFocus'

type ListScopeProps = {
  children: ReactNode
  className?: string
}

// Holds a List and the controls around it, such as a search field: Arrow Down
// or Up from any of them moves focus into the list
const ListScope: FC<ListScopeProps> = ({ children, className }) => (
  <div
    className={className}
    onKeyDown={(e) => {
      const list = e.currentTarget.querySelector<HTMLElement>('.ds-list')
      // The List moves between its own rows
      if (!list || (e.target instanceof Node && list.contains(e.target))) return
      enterList(e, list)
    }}
  >
    {children}
  </div>
)

export default ListScope
