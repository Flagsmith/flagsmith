import React, { ReactElement } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import { AboutOption } from './aboutOptions'

type OnboardingChoiceGroupProps<T extends string> = {
  name: string
  legend: string
  options: AboutOption<T>[]
  value: T
  onChange: (value: T) => void
}

// Native radios behind each card, so arrow keys move between the options.
const OnboardingChoiceGroup = <T extends string>({
  legend,
  name,
  onChange,
  options,
  value,
}: OnboardingChoiceGroupProps<T>): ReactElement => (
  <fieldset className='onboarding-about__group m-0 p-0 border-0'>
    <legend className='mb-3'>
      <BodyText inline weight='semibold' className='text-default'>
        {legend}
      </BodyText>
    </legend>
    <div className='onboarding-about__options'>
      {options.map((option) => (
        <label
          key={option.value}
          className={cn('onboarding-about__card d-flex flex-column gap-1 m-0', {
            'onboarding-about__card--selected': option.value === value,
          })}
        >
          <input
            type='radio'
            className='visually-hidden'
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
          />
          <BodyText inline weight='semibold' className='text-default'>
            {option.title}
          </BodyText>
          <BodyText inline size='sm' muted>
            {option.description}
          </BodyText>
        </label>
      ))}
    </div>
  </fieldset>
)

export default OnboardingChoiceGroup
