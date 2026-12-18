import { useId } from 'react'
import Popover from 'components/base/Popover'
import List from 'components/base/List'
import SelectTrigger from './SelectTrigger'
import SelectOption from './SelectOption'
import { SelectOption as Option, SelectValue } from './types'
import './Select.scss'

export type SelectProps<V extends SelectValue> = {
  'aria-label': string
  options: Option<V>[]
  value?: V | null
  onChange: (value: V) => void
  placeholder?: string
  disabled?: boolean
}

const Select = <V extends SelectValue>({
  'aria-label': ariaLabel,
  disabled = false,
  onChange,
  options,
  placeholder = 'Select…',
  value,
}: SelectProps<V>) => {
  const id = useId()
  const selected = options.find((option) => option.value === value)

  return (
    <Popover
      aria-label={ariaLabel}
      role='listbox'
      renderTrigger={(props, isOpen) => (
        <SelectTrigger
          popoverProps={props}
          id={id}
          aria-label={ariaLabel}
          label={selected?.label}
          placeholder={placeholder}
          isOpen={isOpen}
          disabled={disabled}
        />
      )}
    >
      {(close, asSheet) => (
        <List
          asSheet={asSheet}
          sheetRole='listbox'
          aria-label={ariaLabel}
          className='ds-select__list'
        >
          {options.map((option, index) => (
            <SelectOption
              key={option.value}
              option={option}
              id={`${id}-${index}`}
              isSelected={option.value === value}
              onChange={onChange}
              close={close}
            />
          ))}
        </List>
      )}
    </Popover>
  )
}

export default Select
