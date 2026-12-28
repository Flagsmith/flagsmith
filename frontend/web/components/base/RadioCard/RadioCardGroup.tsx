import React, { ReactElement, ReactNode } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import RadioCard from './RadioCard'
import './RadioCard.scss'

export type RadioCardOption<T extends string> = {
  value: T
  title: ReactNode
  description: ReactNode
}

export type RadioCardGroupProps<T extends string> = {
  name: string
  legend: ReactNode
  options: RadioCardOption<T>[]
  // Null while nothing is picked.
  value: T | null
  onChange: (value: T) => void
  className?: string
}

const RadioCardGroup = <T extends string>({
  className,
  legend,
  name,
  onChange,
  options,
  value,
}: RadioCardGroupProps<T>): ReactElement => (
  <fieldset className={cn('m-0 p-0 border-0', className)}>
    <legend className='mb-3'>
      <BodyText inline weight='semibold'>
        {legend}
      </BodyText>
    </legend>
    <div className='radio-card-group'>
      {options.map((option) => (
        <RadioCard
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

export default RadioCardGroup
