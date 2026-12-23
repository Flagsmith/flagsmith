import React, { FC } from 'react'
import { getStoredOnboardingVariant } from 'common/utils/onboardingEntry'
import { useFirstEvaluation } from 'components/connect/hooks/useFirstEvaluation'
import './SetupPendingDot.scss'

type SetupPendingDotProps = {
  environmentKey?: string
}

// A quiet reminder on "Getting started" until the environment's first
// evaluation, for the single_page arm. Shares the banner's request.
const SetupPendingDot: FC<SetupPendingDotProps> = ({ environmentKey }) => {
  const enabled = getStoredOnboardingVariant() === 'single_page'
  const { status } = useFirstEvaluation({
    environmentKey: environmentKey ?? '',
    skip: !enabled || !environmentKey,
  })
  if (!enabled || status !== 'listening') return null
  return (
    <>
      <span className='setup-pending-dot' aria-hidden />
      <span className='visually-hidden'>(setup not finished)</span>
    </>
  )
}

export default SetupPendingDot
