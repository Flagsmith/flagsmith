import React, { ReactElement, ReactNode } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import SelectableCardRadio from './SelectableCardRadio'

export type SelectableCardRadioOption<T extends string> = {
  value: T
  title: ReactNode
  description: ReactNode
}

// grid fills the row with cards at least 220px wide; stack is one per row
export type SelectableCardRadioGroupLayout = 'grid' | 'stack'

export type SelectableCardRadioGroupProps<T extends string> = {
  name: string
  legend: ReactNode
  options: SelectableCardRadioOption<T>[]
  // Null while nothing is picked yet.
  value: T | null
  onChange: (value: T) => void
  layout?: SelectableCardRadioGroupLayout
  className?: string
}

const SelectableCardRadioGroup = <T extends string>({
  className,
  layout = 'grid',
  legend,
  name,
  onChange,
  options,
  value,
}: SelectableCardRadioGroupProps<T>): ReactElement => (
  <fieldset className={cn('m-0 p-0 border-0', className)}>
    <legend className='mb-3'>
      <BodyText inline weight='semibold' className='text-default'>
        {legend}
      </BodyText>
    </legend>
    <div
      className={`selectable-card-radio-group selectable-card-radio-group--${layout}`}
    >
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
