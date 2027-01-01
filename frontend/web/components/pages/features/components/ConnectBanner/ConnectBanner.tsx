import { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import Confetti from 'components/Confetti'
import { useCelebrateOnce } from 'components/connect/hooks/useCelebrateOnce'
import { CONNECT_SECTION_ID } from 'components/connect/connectSection'
import type { Environment } from 'common/types/responses'
import { useConnectBanner } from './useConnectBanner'

type ConnectBannerProps = {
  environment: Environment
}

const showConnectSection = () => {
  const section = document.getElementById(CONNECT_SECTION_ID)
  if (!section) return
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  section.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' })
  section.focus({ preventScroll: true })
}

// Until the app's first evaluation, points to the connect section below. Then
// "You're live" for a week, celebrated here only if setup didn't already.
const ConnectBanner: FC<ConnectBannerProps> = ({ environment }) => {
  const { dismiss, snooze, view } = useConnectBanner(environment)
  const party = useCelebrateOnce(environment.id, view === 'live')

  if (view === 'waiting') {
    return (
      <Banner
        type='warning'
        title='This environment isn’t connected yet'
        className='mb-4'
        action={
          <div className='d-flex align-items-center gap-2'>
            <Button size='small' variant='text' onClick={snooze}>
              I’ll connect later
            </Button>
            <Button size='small' variant='outline' onClick={showConnectSection}>
              Show me how
            </Button>
          </div>
        }
      >
        Connect your app and run it once. The steps are at the bottom of this
        page.
      </Banner>
    )
  }

  if (view === 'live') {
    return (
      <>
        {party.celebrating && <Confetti onDone={party.stop} />}
        <Banner
          type='success'
          title='You’re live'
          className='mb-4'
          action={
            <IconButton
              aria-label='Dismiss'
              variant='ghost'
              size='small'
              onClick={dismiss}
            >
              <Icon name='close' width={16} />
            </IconButton>
          }
        >
          Your app read its flags from this environment.
        </Banner>
      </>
    )
  }

  return null
}

export default ConnectBanner
