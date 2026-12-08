import { FC, ReactNode } from 'react'
import classNames from 'classnames'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'
import './ListRow.scss'

type ListRowProps = {
  // Prefix for the label and description ids
  id: string
  children: ReactNode
  description?: string
  selected?: boolean
}

// The class for a list of rows; the phone sheet gets larger rows
export const listRowsClassName = (asSheet: boolean) =>
  classNames('ds-list-rows', { 'ds-list-rows--sheet': asSheet })

// The inside of a row; the row element itself takes the ds-list-row class
const ListRow: FC<ListRowProps> = ({ children, description, id, selected }) => (
  <>
    <span className='ds-list-row__content'>
      <span id={`${id}-label`} className='ds-list-row__label'>
        {children}
      </span>
      {description && (
        <BodyText
          inline
          size='sm'
          muted
          id={`${id}-description`}
          className='ds-list-row__description'
        >
          {description}
        </BodyText>
      )}
    </span>
    {selected && (
      <Icon name='checkmark' className='ds-list-row__check' aria-hidden />
    )}
  </>
)

export default ListRow
