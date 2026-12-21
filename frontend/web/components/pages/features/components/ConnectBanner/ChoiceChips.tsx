import React, { KeyboardEvent, useRef } from 'react'
import Chip from 'components/base/Chip'
import { getRovingIndex } from 'components/connect/rovingIndex'

export type ChoiceOption<T extends string> = { id: T; label: string }

type ChoiceChipsProps<T extends string> = {
  'aria-label': string
  options: ChoiceOption<T>[]
  selected: T | null
  onSelect: (id: T) => void
}

// A single select radiogroup of chips with roving focus, like SdkPicker. The
// selected chip is the tab stop, or the first one while nothing is picked.
const ChoiceChips = <T extends string>({
  'aria-label': ariaLabel,
  onSelect,
  options,
  selected,
}: ChoiceChipsProps<T>) => {
  const refs = useRef<Partial<Record<T, HTMLSpanElement | null>>>({})
  const tabStop = selected ?? options[0]?.id

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelect(options[index].id)
      return
    }
    const next = getRovingIndex(e.key, index, options.length)
    if (next === null) return
    e.preventDefault()
    const target = options[next].id
    onSelect(target)
    refs.current[target]?.focus()
  }

  return (
    <div
      role='radiogroup'
      aria-label={ariaLabel}
      className='d-flex flex-wrap gap-2'
    >
      {options.map((option, index) => (
        <Chip
          key={option.id}
          ref={(el) => {
            refs.current[option.id] = el
          }}
          className='font-weight-medium'
          role='radio'
          aria-checked={selected === option.id}
          tabIndex={option.id === tabStop ? 0 : -1}
          variant={selected === option.id ? 'accent' : 'neutral'}
          onClick={() => onSelect(option.id)}
          onKeyDown={(e) => onKeyDown(e, index)}
        >
          {option.label}
        </Chip>
      ))}
    </div>
  )
}

export default ChoiceChips
