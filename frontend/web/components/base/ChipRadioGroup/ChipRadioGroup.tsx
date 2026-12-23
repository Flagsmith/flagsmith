import React, { ReactNode } from 'react'
import classNames from 'classnames'
import Chip, { ChipSize } from 'components/base/Chip'
import { useRovingSelection } from 'common/hooks/useRovingSelection'

export type ChipRadioOption<T extends string> = {
  id: T
  label: ReactNode
  // An icon or logo before the label.
  leading?: ReactNode
}

export type ChipRadioGroupProps<T extends string> = {
  options: ChipRadioOption<T>[]
  value: T | null
  onChange: (id: T) => void
  'aria-label': string
  size?: ChipSize
  className?: string
  // Rendered after the chips in the same row, outside the arrow key order,
  // such as a "More" toggle.
  trailing?: ReactNode
}

// A single select radiogroup of chips. The selected chip is accent and the
// tab stop (the first chip while nothing is picked); arrow keys, Home and End
// move the selection.
const ChipRadioGroup = <T extends string>({
  'aria-label': ariaLabel,
  className,
  onChange,
  options,
  size,
  trailing,
  value,
}: ChipRadioGroupProps<T>) => {
  const { getItemProps } = useRovingSelection({
    ids: options.map((option) => option.id),
    onSelect: onChange,
    selectedId: value,
  })

  return (
    <div
      role='radiogroup'
      aria-label={ariaLabel}
      className={classNames(
        'd-flex flex-wrap align-items-center gap-2',
        className,
      )}
    >
      {options.map((option) => {
        const isSelected = option.id === value
        return (
          <Chip
            key={option.id}
            {...getItemProps(option.id)}
            className='font-weight-medium'
            role='radio'
            size={size}
            aria-checked={isSelected}
            variant={isSelected ? 'accent' : 'neutral'}
            onClick={() => onChange(option.id)}
          >
            {option.leading}
            {option.label}
          </Chip>
        )
      })}
      {trailing}
    </div>
  )
}

export default ChipRadioGroup
