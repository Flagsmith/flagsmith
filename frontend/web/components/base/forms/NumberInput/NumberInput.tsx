import { ChangeEvent, FC, useEffect, useState } from 'react'
import cn from 'classnames'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import { parseValue, stepValue } from './stepValue'
import './NumberInput.scss'

export type NumberInputSize = 'small' | 'default'

export type NumberInputProps = {
  value: number
  onChange: (value: number) => void
  'aria-label': string
  min?: number
  max?: number
  step?: number
  // Shown after the number, such as "%"
  suffix?: string
  size?: NumberInputSize
  disabled?: boolean
  className?: string
}

// A number field with − and + buttons, in place of the browser's spinner,
// which ignores the theme. Arrow keys still step the value.
const NumberInput: FC<NumberInputProps> = ({
  'aria-label': ariaLabel,
  className,
  disabled = false,
  max,
  min,
  onChange,
  size = 'default',
  step = 1,
  suffix,
  value,
}) => {
  // Text while typing, so an empty field can exist until it loses focus
  const [text, setText] = useState(String(value))

  useEffect(() => {
    setText(String(value))
  }, [value])

  const commit = (next: number) => {
    setText(String(next))
    if (next !== value) onChange(next)
  }

  return (
    <div
      role='group'
      aria-label={ariaLabel}
      className={cn('ds-number-input', `ds-number-input--${size}`, className, {
        'ds-number-input--disabled': disabled,
      })}
    >
      <IconButton
        variant='ghost'
        size='small'
        aria-label={`Decrease ${ariaLabel}`}
        disabled={disabled || (min !== undefined && value <= min)}
        onClick={() => commit(stepValue(value, -1, step, min, max))}
      >
        <Icon name='minus' width={16} />
      </IconButton>
      <input
        type='number'
        inputMode='numeric'
        className='ds-number-input__field'
        aria-label={ariaLabel}
        value={text}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onChange={(e: ChangeEvent<HTMLInputElement>) => {
          setText(e.target.value)
          if (e.target.value.trim() !== '') {
            onChange(parseValue(e.target.value, min, max))
          }
        }}
        onBlur={() => commit(parseValue(text, min, max))}
      />
      {suffix && (
        <span className='ds-number-input__suffix' aria-hidden>
          {suffix}
        </span>
      )}
      <IconButton
        variant='ghost'
        size='small'
        aria-label={`Increase ${ariaLabel}`}
        disabled={disabled || (max !== undefined && value >= max)}
        onClick={() => commit(stepValue(value, 1, step, min, max))}
      >
        <Icon name='plus' width={16} />
      </IconButton>
    </div>
  )
}

export default NumberInput
