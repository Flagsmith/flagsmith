import { FC, ReactNode } from 'react'
import classNames from 'classnames'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import './ListItem.scss'

type ListItemProps = {
  // Prefix for the label and description ids
  id: string
  children: ReactNode
  description?: string
  selected?: boolean
}

// For the row element, which also takes useListRow's ref
export const listItemClassName = ({ destructive = false } = {}) =>
  classNames(
    'ds-list-item d-flex align-items-center w-100 py-1 px-3 text-start text-decoration-none',
    { 'ds-list-item--destructive': destructive },
  )

// The inside of a row
const ListItem: FC<ListItemProps> = ({
  children,
  description,
  id,
  selected,
}) => (
  <>
    <span className='ds-list-item__content d-flex flex-fill'>
      <span
        id={`${id}-label`}
        className='ds-list-item__label d-flex align-items-center'
      >
        {children}
      </span>
      {description && (
        <BodyText
          inline
          size='sm'
          muted
          id={`${id}-description`}
          className='ds-list-item__description'
        >
          {description}
        </BodyText>
      )}
    </span>
    {selected && (
      <Icon name='checkmark' className='ds-list-item__check' aria-hidden />
    )}
  </>
)

export default ListItem
