import React, { FC, ReactNode } from 'react'
import { BodyText, HeadingText } from 'components/base/typography'
import './OnboardingHeader.scss'

export type OnboardingHeaderProps = {
  crumb?: string
  title: ReactNode
  subtitle?: ReactNode
  // Extra lines under the subtitle, e.g. the editable resource names.
  children?: ReactNode
}

const OnboardingHeader: FC<OnboardingHeaderProps> = ({
  children,
  crumb,
  subtitle,
  title,
}) => (
  <header className='onboarding-header'>
    {crumb && (
      <BodyText size='xs' muted className='mb-2'>
        {crumb}
      </BodyText>
    )}
    <HeadingText level={1}>{title}</HeadingText>
    {subtitle && (
      <BodyText muted className='mt-2'>
        {subtitle}
      </BodyText>
    )}
    {children}
  </header>
)

export default OnboardingHeader
