import React, { FC, ReactNode } from 'react'
import StepNumber from 'components/base/StepNumber'
import { BodyText } from 'components/base/typography'

type StepHeadingProps = {
  step: number
  children: ReactNode
}

// A numbered step title, shared by the connect panels.
const StepHeading: FC<StepHeadingProps> = ({ children, step }) => (
  <span className='d-flex align-items-center gap-2'>
    <StepNumber step={step} />
    <BodyText inline weight='semibold' className='text-default'>
      {children}
    </BodyText>
  </span>
)

export default StepHeading
