import React, { ReactElement, ReactNode } from 'react'
import cn from 'classnames'
import './SelectableCard.scss'

export type SelectableCardRadioProps<T extends string> = {
  name: string
  value: T
  checked: boolean
  onChange: (value: T) => void
  title: ReactNode
  description: ReactNode
  disabled?: boolean
  className?: string
  // Extra content below the description
  children?: ReactNode
}

// SelectableCard as one option of a radio group: a label around a hidden
// native radio, so arrow keys move between the cards that share a name.
const SelectableCardRadio = <T extends string>({
  checked,
  children,
  className,
  description,
  disabled,
  name,
  onChange,
  title,
  value,
}: SelectableCardRadioProps<T>): ReactElement => (
  <label
    className={cn(
      'selectable-card selectable-card--radio m-0',
      { 'selectable-card--disabled': disabled },
      className,
    )}
  >
    <input
      type='radio'
      className='visually-hidden'
      name={name}
      value={value}
      checked={checked}
      disabled={disabled}
      onChange={() => onChange(value)}
    />
    <span className='selectable-card__body'>
      <span className='selectable-card__content'>
        <span className='selectable-card__title'>{title}</span>
        <span className='selectable-card__description'>{description}</span>
        {children}
      </span>
    </span>
  </label>
)

export default SelectableCardRadio
