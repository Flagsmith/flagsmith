import { KeyboardEvent, useRef, useState } from 'react'
import List from 'components/base/List'
import SelectOption from './SelectOption'
import SelectSearch from './SelectSearch'
import SelectStatus from './SelectStatus'
import { panelStatus } from './panelStatus'
import { filterOptions } from './filterOptions'
import { optionClick } from './optionClick'
import { SelectOption as Option, SelectValue } from './types'

type SelectPanelProps<V extends SelectValue> = {
  'aria-label': string
  id: string
  options: Option<V>[]
  value?: V | null
  onChange: (value: V) => void
  close: () => void
  asSheet: boolean
  searchable: boolean
  isLoading: boolean
  emptyMessage: string
}

// Mounts on open, so the search starts empty each time
const SelectPanel = <V extends SelectValue>({
  'aria-label': ariaLabel,
  asSheet,
  close,
  emptyMessage,
  id,
  isLoading,
  onChange,
  options,
  searchable,
  value,
}: SelectPanelProps<V>) => {
  const [query, setQuery] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const shown = filterOptions(options, query)
  const status = panelStatus(isLoading, options.length, shown.length)

  const onSearchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      listRef.current?.querySelector<HTMLElement>('[role="option"]')?.focus()
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      const first =
        status === 'options' && shown.find((option) => !option.disabled)
      if (!first) return
      const isSelected = first.value === value
      if (optionClick(false, isSelected) === 'change') onChange(first.value)
      close()
    }
  }

  return (
    <>
      {searchable && (
        <SelectSearch
          aria-label={ariaLabel}
          value={query}
          onChange={setQuery}
          onKeyDown={onSearchKeyDown}
        />
      )}
      <div ref={listRef} hidden={status !== 'options'}>
        <List
          asSheet={asSheet}
          sheetRole='listbox'
          ownsRole={searchable}
          aria-label={ariaLabel}
        >
          {shown.map((option) => (
            <SelectOption
              key={option.value}
              option={option}
              id={`${id}-${options.indexOf(option)}`}
              isSelected={option.value === value}
              onChange={onChange}
              close={close}
            />
          ))}
        </List>
      </div>
      <SelectStatus
        status={status}
        count={searchable ? shown.length : null}
        emptyMessage={emptyMessage}
      />
    </>
  )
}

export default SelectPanel
