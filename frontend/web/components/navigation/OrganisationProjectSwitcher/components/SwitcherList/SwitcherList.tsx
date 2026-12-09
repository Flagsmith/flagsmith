import { FC, KeyboardEvent, ReactNode, useId, useRef, useState } from 'react'
import classNames from 'classnames'
import Input from 'components/base/forms/Input'
import { BodyText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import Skeleton from 'components/Skeleton'
import Button from 'components/base/forms/Button'
import BareButton from 'components/base/forms/BareButton'
import List, { ListItem, listItemClassName } from 'components/base/List'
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
  asSheet?: boolean
}

const SKELETON_WIDTHS = [180, 140, 200]

const SwitcherList: FC<SwitcherListProps> = ({
  asSheet = false,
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
}) => {
  const id = useId()
  const rowsRef = useRef<HTMLDivElement>(null)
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
    return (
      <List asSheet={asSheet} role='listbox' aria-label={label}>
        {matches.map((item) => (
          <BareButton
            key={item.id}
            className={listItemClassName()}
            role='option'
            aria-selected={item.id === selectedId}
            title={item.name}
            onClick={() => onSelect(item)}
          >
            <ListItem id={`${id}-${item.id}`} selected={item.id === selectedId}>
              <span className='text-truncate'>{item.name}</span>
            </ListItem>
          </BareButton>
        ))}
      </List>
    )
  }

  // From the search, Arrow Down moves to the list's Tab stop and Arrow Up to
  // the last row
  const focusRows = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const rows = Array.from(
      rowsRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
    )
    const row =
      e.key === 'ArrowUp'
        ? rows[rows.length - 1]
        : rows.find((r) => r.tabIndex === 0)
    if (!row) return
    e.preventDefault()
    rows.forEach((r) => (r.tabIndex = r === row ? 0 : -1))
    row.focus()
  }

  return (
    <div
      className={classNames('switcher-list d-flex gap-1 h-100', {
        'switcher-list--sheet': asSheet,
      })}
    >
      <Input
        search
        autoFocus={autoFocus}
        value={search}
        onChange={(e: { target: { value: string } }) =>
          setSearch(e.target.value)
        }
        onKeyDown={focusRows}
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
        ref={rowsRef}
        className='switcher-list__rows d-flex gap-1 overflow-y-auto'
      >
        {renderContent()}
      </div>
      {footer}
    </div>
  )
}

export default SwitcherList
