import React, { FC, ReactNode } from 'react'
import { BodyText } from 'components/base/typography'
import './StepHeading.scss'

type StepHeadingProps = {
  step: number
  children: ReactNode
}

// A numbered step title, shared by the connect panels.
const StepHeading: FC<StepHeadingProps> = ({ children, step }) => (
  <span className='d-flex align-items-center gap-2'>
    <BodyText
      inline
      size='xs'
      weight='semibold'
      className='step-heading__num d-inline-flex align-items-center justify-content-center flex-shrink-0 rounded-full bg-surface-action'
    >
      {step}
    </BodyText>
    <BodyText inline weight='semibold' className='text-default'>
      {children}
    </BodyText>
  </span>
)

export default StepHeading
