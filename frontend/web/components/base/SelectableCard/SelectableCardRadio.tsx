import React, { ReactElement, ReactNode } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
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
}

// A hidden native radio, so arrow keys move between cards sharing a name.
const SelectableCardRadio = <T extends string>({
  checked,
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
      'selectable-card selectable-card--radio m-0 cursor-pointer',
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
        <BodyText inline weight='medium' className='text-default'>
          {title}
        </BodyText>
        <BodyText inline size='sm' muted>
          {description}
        </BodyText>
      </span>
    </span>
  </label>
)

export default SelectableCardRadio
