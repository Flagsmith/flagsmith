import { FC, ReactNode } from 'react'
import classNames from 'classnames'
import { moveFocus, setTabStop } from './listFocus'
import './List.scss'

type ListProps = {
  children: ReactNode
  // The phone sheet gets larger rows
  asSheet: boolean
  role?: 'menu' | 'listbox'
  'aria-label'?: string
  className?: string
}

// Arrow keys, Home and End move between the rows
const List: FC<ListProps> = ({ asSheet, children, className, ...rest }) => (
  <div
    {...rest}
    ref={setTabStop}
    className={classNames('ds-list', { 'ds-list--sheet': asSheet }, className)}
    onKeyDown={moveFocus}
  >
    {children}
  </div>
)

export default List
