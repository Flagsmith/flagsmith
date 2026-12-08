import { FC, ReactNode } from 'react'
import Icon from 'components/icons/Icon'
import { BodyText } from 'components/base/typography'

type ListItemProps = {
  // Prefix for the label and description ids
  id: string
  children: ReactNode
  description?: string
  selected?: boolean
}

// The inside of a row; the row element itself takes the ds-list-item class
const ListItem: FC<ListItemProps> = ({
  children,
  description,
  id,
  selected,
}) => (
  <>
    <span className='ds-list-item__content'>
      <span id={`${id}-label`} className='ds-list-item__label'>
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
