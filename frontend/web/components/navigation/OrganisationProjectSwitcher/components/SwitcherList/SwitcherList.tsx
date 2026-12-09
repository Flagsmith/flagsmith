import { FC, KeyboardEvent, ReactNode, useState } from 'react'
import classNames from 'classnames'
import Input from 'components/base/forms/Input'
import { BodyText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import Skeleton from 'components/Skeleton'
import Button from 'components/base/forms/Button'
import { nextListIndex } from 'components/base/List/listFocus'
import SwitcherItem, {
  SwitcherVariant,
} from 'components/navigation/OrganisationProjectSwitcher/components/SwitcherItem'
import {
  filterByName,
  listState,
} from 'components/navigation/OrganisationProjectSwitcher/utils/listState'

import './SwitcherList.scss'

export type SwitcherListItem = { id: number; name: string }

export type SwitcherListProps = {
  label: string
  // Plural, for the copy, e.g. "projects"
  itemName: string
  items: SwitcherListItem[] | undefined
  selectedId: number | undefined
  onSelect: (item: SwitcherListItem) => void
  autoFocus?: boolean
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  // Shown when the list is empty without a search
  empty?: ReactNode
  footer?: ReactNode
  // Taller rows and no height cap on the phone sheet
  variant?: SwitcherVariant
}

const SKELETON_WIDTHS = [180, 140, 200]

// Arrow keys move from the search into the rows and between rows. Home and
// End stay with the search caret, and the footer keeps its own keys.
const moveFocus = (e: KeyboardEvent<HTMLDivElement>) => {
  const rows = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>('[data-switcher-item]'),
  )
  const index = rows.findIndex((row) => row === e.target)
  const fromSearch =
    e.target instanceof HTMLInputElement &&
    (e.key === 'ArrowDown' || e.key === 'ArrowUp')
  if (index === -1 && !fromSearch) return
  const next = nextListIndex(e.key, index, rows.length)
  if (next === null || !rows.length) return
  e.preventDefault()
  rows[next].focus()
}

const SwitcherList: FC<SwitcherListProps> = ({
  autoFocus,
  empty,
  footer,
  isError,
  isLoading,
  itemName,
  items,
  label,
  onRetry,
  onSelect,
  selectedId,
  variant = 'compact',
}) => {
  const [search, setSearch] = useState('')
  const matches = filterByName(items, search)
  const state = listState({
    isError,
    isLoading,
    itemCount: items?.length ?? 0,
    matchCount: matches.length,
  })

  const renderContent = () => {
    if (state === 'loading') {
      return (
        <>
          <span role='status' className='visually-hidden'>
            Loading {itemName}
          </span>
          {SKELETON_WIDTHS.map((width) => (
            <div key={width} className='px-3 py-2'>
              <Skeleton width={width} height={12} className='my-1' />
            </div>
          ))}
        </>
      )
    }
    if (state === 'error') {
      return (
        <EmptyState
          status='error'
          title={`Couldn’t load ${itemName}`}
          description='Check your connection and try again.'
          onRetry={onRetry}
        />
      )
    }
    if (state === 'empty') return empty
    if (state === 'no-results') {
      return (
        <EmptyState
          icon='search'
          title={`No ${itemName} match “${search}”`}
          description='Check the spelling or try another name.'
          action={
            <Button theme='text' onClick={() => setSearch('')}>
              Clear search
            </Button>
          }
        />
      )
    }
    return matches.map((item) => (
      <SwitcherItem
        key={item.id}
        name={item.name}
        selected={item.id === selectedId}
        variant={variant}
        onSelect={() => onSelect(item)}
      />
    ))
  }

  return (
    <div
      className={classNames('d-flex flex-column gap-1 h-100', {
        'switcher-list--touch': variant === 'touch',
      })}
      onKeyDown={moveFocus}
    >
      <Input
        search
        autoFocus={autoFocus}
        value={search}
        onChange={(e: { target: { value: string } }) =>
          setSearch(e.target.value)
        }
        size='small'
        placeholder={`Search ${itemName}`}
        aria-label={`Search ${itemName}`}
      />
      <BodyText
        size='xs'
        weight='semibold'
        muted
        className='pt-2 pb-1 px-3 text-truncate'
      >
        {label}
      </BodyText>
      <div
        className='switcher-list__rows d-flex flex-column gap-1 overflow-y-auto'
        aria-busy={state === 'loading'}
        aria-label={label}
        role='group'
      >
        {renderContent()}
      </div>
      {footer}
    </div>
  )
}

export default SwitcherList
