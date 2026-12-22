import React, { FC, ReactNode } from 'react'
import Icon from 'components/icons/Icon'
import { ChevronDownIcon, ChevronUpIcon } from 'components/icons'
import BareButton from 'components/base/forms/BareButton'
import classNames from 'classnames'
import { SortOrder } from 'common/types/requests'
import './TableFilterItem.scss'
import { BodyText } from 'components/base/typography'

type TableFilterItemType = {
  isActive?: boolean
  // For sort options: the active one shows its direction instead of a tick
  sortOrder?: SortOrder
  subtitle?: string
  title: string | ReactNode
  onClick: () => void
}

const MARKER_SIZE = 16

// A tick for filters, the direction for sort. The new library has no plain
// tick yet, so that one stays on the old set.
const Marker: FC<{ sortOrder?: SortOrder; className: string }> = ({
  className,
  sortOrder,
}) => {
  if (!sortOrder) {
    return <Icon name='checkmark' width={MARKER_SIZE} className={className} />
  }
  const Chevron = sortOrder === SortOrder.ASC ? ChevronUpIcon : ChevronDownIcon
  return <Chevron width={MARKER_SIZE} className={className} />
}

const TableFilterItem: FC<TableFilterItemType> = ({
  isActive,
  onClick,
  sortOrder,
  subtitle,
  title,
  ...rest
}) => {
  return (
    <BareButton
      {...rest}
      // Toggled filter or the active sort option
      aria-pressed={!!isActive}
      onClick={onClick}
      className='table-filter-item'
    >
      <span className='d-flex align-items-center justify-content-between gap-2 px-3 py-2 overflow-hidden'>
        <span className='overflow-ellipsis'>
          {title}
          {subtitle && (
            <BodyText inline size='sm' muted className='d-block'>
              {subtitle}
            </BodyText>
          )}
        </span>
        <Marker
          sortOrder={sortOrder}
          className={classNames('text-default flex-shrink-0', {
            'opacity-0': !isActive,
          })}
        />
      </span>
    </BareButton>
  )
}

export default TableFilterItem
