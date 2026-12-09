import classNames from 'classnames'
import { useRef } from 'react'
import BareButton from 'components/base/forms/BareButton'
import IconButton from 'components/base/IconButton'
import { PopoverTriggerProps } from 'components/base/Popover'
import { ChevronDownIcon, CrossIcon } from 'components/icons'
import { colorIconDisabled, colorIconSecondary } from 'common/theme/tokens'
import './SelectTrigger.scss'

type SelectTriggerProps = {
  popoverProps: PopoverTriggerProps
  // Prefix for the name and value ids
  id: string
  'aria-label': string
  // The chosen option's label; the placeholder shows without one
  label?: string
  placeholder: string
  isOpen: boolean
  disabled: boolean
  // Shows a clear button while there is a value
  onClear?: () => void
}

const SelectTrigger = ({
  'aria-label': ariaLabel,
  disabled,
  id,
  isOpen,
  label,
  onClear,
  placeholder,
  popoverProps,
}: SelectTriggerProps) => {
  const ref = useRef<HTMLButtonElement | null>(null)
  const canClear = !!onClear && !!label && !disabled
  return (
    // The clear button can't sit inside the trigger button, so it overlays it
    <div className='position-relative'>
      <BareButton
        {...popoverProps}
        ref={(node: HTMLButtonElement | null) => {
          popoverProps.ref(node)
          ref.current = node
        }}
        disabled={disabled}
        // Popover only sets this on desktop; phones need it too
        role='combobox'
        // Read as the name, then the value
        aria-labelledby={`${id}-name ${id}-value`}
        className={classNames(
          'ds-select-trigger d-flex align-items-center justify-content-between gap-2 w-100 px-3 rounded-md bg-surface-default text-start',
          {
            'ds-select-trigger--clearable': canClear,
            'ds-select-trigger--open': isOpen,
          },
        )}
      >
        <span id={`${id}-name`} hidden>
          {ariaLabel}
        </span>
        <span
          id={`${id}-value`}
          className={classNames('text-truncate', {
            'fw-normal': !label,
            // Disabled takes the field's disabled colour
            'text-tertiary': !label && !disabled,
          })}
        >
          {label ?? placeholder}
        </span>
        <ChevronDownIcon
          width={20}
          fill={disabled ? colorIconDisabled : colorIconSecondary}
          className='flex-shrink-0'
        />
      </BareButton>
      {canClear && (
        <IconButton
          variant='ghost'
          size='small'
          aria-label={`Clear ${ariaLabel}`}
          className='ds-select-trigger__clear position-absolute top-50 translate-middle-y'
          onClick={() => {
            onClear()
            ref.current?.focus()
          }}
        >
          <CrossIcon width={16} />
        </IconButton>
      )}
    </div>
  )
}

export default SelectTrigger
