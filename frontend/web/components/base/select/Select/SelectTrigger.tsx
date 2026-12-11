import classNames from 'classnames'
import BareButton from 'components/base/forms/BareButton'
import { PopoverTriggerProps } from 'components/base/Popover'
import { ChevronDownIcon } from 'components/icons'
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
}

const SelectTrigger = ({
  'aria-label': ariaLabel,
  disabled,
  id,
  isOpen,
  label,
  placeholder,
  popoverProps,
}: SelectTriggerProps) => (
  <BareButton
    {...popoverProps}
    disabled={disabled}
    // Popover only sets this on desktop; phones need it too
    role='combobox'
    // Read as the name, then the value
    aria-labelledby={`${id}-name ${id}-value`}
    className={classNames(
      'ds-select-trigger d-flex align-items-center justify-content-between gap-2 w-100 px-3 rounded-md bg-surface-default text-start',
      { 'ds-select-trigger--open': isOpen },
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
)

export default SelectTrigger
