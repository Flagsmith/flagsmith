import { useId } from 'react'
import classNames from 'classnames'
import Popover from 'components/base/Popover'
import BareButton from 'components/base/forms/BareButton'
import List, { ListItem, listItemClassName } from 'components/base/List'
import ChevronDownIcon from 'components/icons/ChevronDownIcon'
import { optionClick } from './optionClick'
import './Select.scss'

export type SelectValue = string | number

export type SelectOption<V extends SelectValue> = {
  value: V
  label: string
  description?: string
  disabled?: boolean
}

export type SelectProps<V extends SelectValue> = {
  'aria-label': string
  options: SelectOption<V>[]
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
        <BareButton
          {...props}
          disabled={disabled}
          // Popover only sets this on desktop; phones need it too
          role='combobox'
          // Read as the name, then the value
          aria-labelledby={`${id}-name ${id}-value`}
          className={classNames(
            'ds-select__trigger d-flex align-items-center justify-content-between gap-2 w-100 px-3 rounded-md bg-surface-default text-start',
            { 'ds-select__trigger--open': isOpen },
          )}
        >
          <span id={`${id}-name`} hidden>
            {ariaLabel}
          </span>
          <span
            id={`${id}-value`}
            className={classNames('text-truncate', {
              'fw-normal': !selected,
              // Disabled takes the field's disabled colour
              'text-tertiary': !selected && !disabled,
            })}
          >
            {selected?.label ?? placeholder}
          </span>
          <ChevronDownIcon
            width={20}
            className='ds-select__chevron flex-shrink-0'
          />
        </BareButton>
      )}
    >
      {(close, asSheet) => (
        <List
          asSheet={asSheet}
          sheetRole='listbox'
          aria-label={ariaLabel}
          className='ds-select__list'
        >
          {options.map((option, index) => {
            const optionId = `${id}-${index}`
            const isSelected = option.value === value
            return (
              <BareButton
                key={option.value}
                className={listItemClassName()}
                role='option'
                aria-selected={isSelected}
                aria-disabled={option.disabled || undefined}
                aria-labelledby={`${optionId}-label`}
                aria-describedby={
                  option.description ? `${optionId}-description` : undefined
                }
                onClick={() => {
                  const action = optionClick(!!option.disabled, isSelected)
                  if (action === 'ignore') return
                  if (action === 'change') onChange(option.value)
                  close()
                }}
              >
                <ListItem
                  id={optionId}
                  description={option.description}
                  selected={isSelected}
                >
                  {option.label}
                </ListItem>
              </BareButton>
            )
          })}
        </List>
      )}
    </Popover>
  )
}

export default Select
