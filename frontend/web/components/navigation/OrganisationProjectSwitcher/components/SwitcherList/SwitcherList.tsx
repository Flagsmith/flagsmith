import { FC, ReactNode, useRef, useState } from 'react'
import classNames from 'classnames'
import Input from 'components/base/forms/Input'
import { BodyText } from 'components/base/typography'
import EmptyState from 'components/EmptyState'
import Skeleton from 'components/Skeleton'
import Button from 'components/base/forms/Button'
import { enterList } from 'components/base/List/listFocus'
import SwitcherOptions, {
  SwitcherListItem,
} from 'components/navigation/OrganisationProjectSwitcher/components/SwitcherOptions'
import {
  filterByName,
  listState,
} from 'components/navigation/OrganisationProjectSwitcher/utils/listState'

import './SwitcherList.scss'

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
  // When a heading above already names the list
  hideLabel?: boolean
}

const SKELETON_WIDTHS = [180, 140, 200]

const SwitcherList: FC<SwitcherListProps> = ({
  asSheet = false,
  autoFocus,
  empty,
  footer,
  hideLabel,
  isError,
  isLoading,
  itemName,
  items,
  label,
  onRetry,
  onSelect,
  selectedId,
}) => {
  const rowsRef = useRef<HTMLDivElement>(null)
  const [search, setSearch] = useState('')
  // Phones skip it for short lists, which are quicker to scan. Loading counts
  // as short, so it doesn't show and then go.
  const hasSearch = !asSheet || (items?.length ?? 0) > 5
  // A hidden search never filters
  const matches = filterByName(items, hasSearch ? search : '')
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
      <SwitcherOptions
        label={label}
        items={matches}
        selectedId={selectedId}
        onSelect={onSelect}
        asSheet={asSheet}
      />
    )
  }

  return (
    <div
      className={classNames('switcher-list d-flex gap-1 h-100', {
        'switcher-list--sheet': asSheet,
      })}
    >
      {hasSearch && (
        <Input
          search
          autoFocus={autoFocus}
          value={search}
          onChange={(e: { target: { value: string } }) =>
            setSearch(e.target.value)
          }
          onKeyDown={(e) => enterList(e, rowsRef.current)}
          // Lighter on desktop; the sheet keeps the full field for fingers
          size={asSheet ? 'small' : 'xSmall'}
          underline={!asSheet}
          placeholder={`Search ${itemName}`}
          aria-label={`Search ${itemName}`}
        />
      )}
      {!hideLabel && (
        <BodyText
          size='xs'
          weight='semibold'
          muted
          className='pt-2 pb-1 px-3 text-truncate'
        >
          {label}
        </BodyText>
      )}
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
