import { FC, KeyboardEvent, ReactNode } from 'react'
import Input from 'components/base/forms/Input'
import { BodyText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import Skeleton from 'components/Skeleton'
import Button from 'components/base/forms/Button'
import { nextMenuIndex } from 'components/base/DropdownMenu/menuFocus'
import SwitcherItem from './SwitcherItem'

export type SwitcherListItem = { id: number; name: string }

type SwitcherListProps = {
  label: string
  // Plural noun for the copy, e.g. "projects"
  noun: string
  items: SwitcherListItem[] | undefined
  selectedId: number | undefined
  onSelect: (item: SwitcherListItem) => void
  search: string
  onSearchChange: (search: string) => void
  autoFocus?: boolean
  isLoading?: boolean
  isError?: boolean
  onRetry?: () => void
  // Shown when the list is empty without a search
  empty?: ReactNode
  footer?: ReactNode
}

const SKELETON_WIDTHS = [180, 140, 200]

// Arrow keys move from the search into the rows and between rows
const moveFocus = (e: KeyboardEvent<HTMLDivElement>) => {
  const rows = Array.from(
    e.currentTarget.querySelectorAll<HTMLElement>('[data-switcher-item]'),
  )
  const index = rows.findIndex((row) => row === e.target)
  const next = nextMenuIndex(e.key, index, rows.length)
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
  items,
  label,
  noun,
  onRetry,
  onSearchChange,
  onSelect,
  search,
  selectedId,
}) => {
  const query = search.trim().toLowerCase()
  const matches = (items ?? []).filter((item) =>
    item.name.toLowerCase().includes(query),
  )

  const renderContent = () => {
    if (isLoading) {
      return SKELETON_WIDTHS.map((width) => (
        <div key={width} className='px-3 py-2'>
          <Skeleton width={width} height={12} className='my-1' />
        </div>
      ))
    }
    if (isError) {
      return (
        <EmptyState
          status='error'
          title={`Couldn’t load ${noun}`}
          description='Check your connection and try again.'
          onRetry={onRetry}
        />
      )
    }
    if (!items?.length) return empty
    if (!matches.length) {
      return (
        <EmptyState
          icon='search'
          title={`No ${noun} match “${search}”`}
          description='Check the spelling or try another name.'
          action={
            <Button theme='text' onClick={() => onSearchChange('')}>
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
        onSelect={() => onSelect(item)}
      />
    ))
  }

  return (
    <div className='d-flex flex-column gap-1 h-100' onKeyDown={moveFocus}>
      <Input
        search
        autoFocus={autoFocus}
        value={search}
        onChange={(e: { target: { value: string } }) =>
          onSearchChange(e.target.value)
        }
        size='small'
        placeholder={`Search ${noun}`}
        aria-label={`Search ${noun}`}
      />
      <BodyText size='xs' weight='semibold' muted className='pt-2 pb-1 px-3'>
        {label}
      </BodyText>
      <div className='org-project-switcher__rows d-flex flex-column gap-1 overflow-y-auto'>
        {renderContent()}
      </div>
      {footer}
    </div>
  )
}

export default SwitcherList
