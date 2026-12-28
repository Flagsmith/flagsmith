import { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Switch from 'components/Switch'
import './OnboardingStatusStrip.scss'

export type OnboardingStatusStripProps = {
  connected: boolean
  // The first evaluation happened while this page was open.
  justConnected: boolean
  // The first evaluation is being celebrated.
  celebrating?: boolean
  featureName: string
  enabled: boolean
  // Flag state still loading, or a toggle in flight.
  toggleBusy?: boolean
  flagError?: boolean
  onToggle: (enabled: boolean) => void
  onRetryFlag?: () => void
  // Leaves setup before connecting.
  onLater: () => void
}

// Waiting is expected here, so it reads as info rather than a warning.
const OnboardingStatusStrip: FC<OnboardingStatusStripProps> = ({
  celebrating,
  connected,
  enabled,
  featureName,
  flagError,
  justConnected,
  onLater,
  onRetryFlag,
  onToggle,
  toggleBusy,
}) => {
  const flagLabel = featureName || 'your flag'

  if (!connected) {
    return (
      <Banner
        className='onboarding-status-strip position-sticky'
        type='info'
        title='Listening for your app…'
        action={
          <Button size='small' theme='text' onClick={onLater}>
            I’ll connect later
          </Button>
        }
      >
        Run it once with the snippet above. This updates on its own.
      </Banner>
    )
  }

  if (flagError) {
    return (
      <Banner
        className='onboarding-status-strip position-sticky'
        type='error'
        title={`Couldn’t load ${flagLabel}`}
        action={
          <Button size='small' theme='text' onClick={onRetryFlag}>
            Retry
          </Button>
        }
      >
        Your app is connected. Retry to turn the flag on here.
      </Banner>
    )
  }

  return (
    <Banner
      className='onboarding-status-strip position-sticky'
      type='success'
      title={`${
        justConnected || celebrating ? 'You’re live 🎉' : 'You’re live.'
      } Your app ${justConnected ? 'just read' : 'reads'} ${flagLabel}`}
      action={
        <span className='d-flex align-items-center gap-2'>
          <code className='d-none d-md-inline'>{flagLabel}</code>
          <Switch
            checked={enabled}
            disabled={toggleBusy}
            onChange={onToggle}
            aria-label={`Toggle ${flagLabel}`}
          />
        </span>
      }
    >
      Turn it on here, then reload your app to see the change.
    </Banner>
  )
}

export default OnboardingStatusStrip
