import React, { ReactElement, ReactNode } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import SelectableCardRadio from './SelectableCardRadio'

export type SelectableCardRadioOption<T extends string> = {
  value: T
  title: ReactNode
  description: ReactNode
}

export type SelectableCardRadioGroupProps<T extends string> = {
  name: string
  legend: ReactNode
  options: SelectableCardRadioOption<T>[]
  // Null while nothing is picked.
  value: T | null
  onChange: (value: T) => void
  className?: string
}

const SelectableCardRadioGroup = <T extends string>({
  className,
  legend,
  name,
  onChange,
  options,
  value,
}: SelectableCardRadioGroupProps<T>): ReactElement => (
  <fieldset className={cn('m-0 p-0 border-0', className)}>
    <legend className='mb-3'>
      <BodyText inline weight='semibold'>
        {legend}
      </BodyText>
    </legend>
    <div className='selectable-card-radio-group'>
      {options.map((option) => (
        <SelectableCardRadio
          key={option.value}
          name={name}
          value={option.value}
          checked={option.value === value}
          onChange={onChange}
          title={option.title}
          description={option.description}
        />
      ))}
    </div>
  </fieldset>
)

export default SelectableCardRadioGroup
