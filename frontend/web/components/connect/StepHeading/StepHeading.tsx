import React, { FC, ReactNode } from 'react'
import cn from 'classnames'
import { BodyText } from 'components/base/typography'
import './StepHeading.scss'

type StepHeadingProps = {
  step: number
  children: ReactNode
  // A step people can skip: the number is drawn quieter.
  optional?: boolean
}

// A numbered step title, shared by the connect panels.
const StepHeading: FC<StepHeadingProps> = ({ children, optional, step }) => (
  <span className='d-flex align-items-center gap-2'>
    <BodyText
      inline
      size='xs'
      weight='semibold'
      className={cn('step-heading__num', {
        'step-heading__num--optional': optional,
      })}
    >
      {step}
    </BodyText>
    <BodyText inline weight='semibold' className='text-default'>
      {children}
    </BodyText>
  </span>
)

export default StepHeading
