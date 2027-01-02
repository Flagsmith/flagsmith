import { useId } from 'react'
import Popover from 'components/base/Popover'
import SelectTrigger from './SelectTrigger'
import SelectPanel from './SelectPanel'
import { SelectOption as Option, SelectValue } from './types'
import './Select.scss'

// Clearing hands back null, so only a clearable Select's onChange takes it
type SelectChange<V extends SelectValue> =
  | { clearable?: false; onChange: (value: V) => void }
  | { clearable: true; onChange: (value: V | null) => void }

export type SelectProps<V extends SelectValue> = SelectChange<V> & {
  'aria-label': string
  options: Option<V>[]
  value?: V | null
  placeholder?: string
  disabled?: boolean
  // Adds a field that filters the options by label
  searchable?: boolean
  isLoading?: boolean
  // Shown when there are no options at all
  emptyMessage?: string
}

const Select = <V extends SelectValue>({
  'aria-label': ariaLabel,
  clearable,
  disabled = false,
  emptyMessage = 'No options',
  isLoading = false,
  onChange,
  options,
  placeholder = 'Select…',
  searchable = false,
  value,
}: SelectProps<V>) => {
  const id = useId()
  const selected = options.find((option) => option.value === value)

  return (
    <Popover
      aria-label={ariaLabel}
      className='ds-select__panel'
      // The search field can't sit inside a listbox, so the panel is a dialog
      role={searchable ? 'dialog' : 'listbox'}
      renderTrigger={(props, isOpen) => (
        <SelectTrigger
          popoverProps={props}
          id={id}
          aria-label={ariaLabel}
          label={selected?.label}
          placeholder={placeholder}
          isOpen={isOpen}
          disabled={disabled}
          onClear={clearable ? () => onChange(null) : undefined}
        />
      )}
    >
      {(close, asSheet) => (
        <SelectPanel
          aria-label={ariaLabel}
          id={id}
          options={options}
          value={value}
          onChange={onChange}
          close={close}
          asSheet={asSheet}
          searchable={searchable}
          isLoading={isLoading}
          emptyMessage={emptyMessage}
        />
      )}
    </Popover>
  )
}

export default Select
