import React, { FC } from 'react'
import Banner from 'components/base/Banner'
import Switch from 'components/Switch'
import './OnboardingStatusStrip.scss'

export type OnboardingStatusStripProps = {
  connected: boolean
  featureName: string
  enabled: boolean
  // Flag state still loading or a toggle in flight.
  toggleBusy?: boolean
  onToggle: (enabled: boolean) => void
}

const OnboardingStatusStrip: FC<OnboardingStatusStripProps> = ({
  connected,
  enabled,
  featureName,
  onToggle,
  toggleBusy,
}) => {
  const flagLabel = featureName || 'your flag'
  return (
    <Banner
      className='onboarding-status-strip'
      type={connected ? 'success' : 'warning'}
      title={
        connected
          ? `Connected. Your app just read ${flagLabel}`
          : `Waiting for your app to read ${flagLabel}`
      }
      action={
        <span className='d-flex align-items-center gap-2'>
          <code className='onboarding-status-strip__flag'>{flagLabel}</code>
          <Switch
            checked={enabled}
            disabled={!connected || toggleBusy}
            onChange={onToggle}
            aria-label={`Toggle ${flagLabel}`}
          />
        </span>
      }
    >
      {connected
        ? 'Turn it on here, then reload your app to see the change.'
        : 'Run your app once. This updates on its own.'}
    </Banner>
  )
}

export default OnboardingStatusStrip
