import { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Switch from 'components/Switch'
import './OnboardingStatusStrip.scss'

export type OnboardingStatusStripProps = {
  connected: boolean
  // The first evaluation happened while this page was open.
  justConnected: boolean
  featureName: string
  enabled: boolean
  // Flag state still loading, or a toggle in flight.
  toggleBusy?: boolean
  // The flag couldn't load, so it can't be toggled.
  flagError?: boolean
  onToggle: (enabled: boolean) => void
  onRetryFlag?: () => void
  // Leaves setup before connecting. Only offered while waiting.
  onLater?: () => void
}

// Listens while setup is open, then hands over the flag once the app connects.
// Waiting is expected here, so it reads as info rather than a warning.
const OnboardingStatusStrip: FC<OnboardingStatusStripProps> = ({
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
          onLater && (
            <Button size='small' theme='text' onClick={onLater}>
              I’ll connect later
            </Button>
          )
        }
      >
        Run it once with the snippet above. This updates on its own.
      </Banner>
    )
  }

  return (
    <Banner
      className='onboarding-status-strip position-sticky'
      type='success'
      title={
        justConnected
          ? `You’re live. Your app just read ${flagLabel}`
          : `You’re live. Your app reads ${flagLabel}`
      }
      action={
        flagError ? (
          <Button size='small' theme='text' onClick={onRetryFlag}>
            Retry
          </Button>
        ) : (
          <span className='d-flex align-items-center gap-2'>
            <code className='d-none d-md-inline'>{flagLabel}</code>
            <Switch
              checked={enabled}
              disabled={toggleBusy}
              onChange={onToggle}
              aria-label={`Toggle ${flagLabel}`}
            />
          </span>
        )
      }
    >
      {flagError
        ? 'Couldn’t load your flag. Retry to turn it on here.'
        : 'Turn it on here, then reload your app to see the change.'}
    </Banner>
  )
}

export default OnboardingStatusStrip
