import React, { FC } from 'react'
import { useHistory } from 'react-router-dom'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import IconButton from 'components/base/IconButton'
import Icon from 'components/icons/Icon'
import Confetti from 'components/connect/Confetti'
import { useCelebrateOnce } from 'components/connect/hooks/useCelebrateOnce'
import ConnectedBody from './ConnectedBody'
import { scrollToSection } from './scrollToSection'
import { trackConnectBannerAction } from './tracking'
import { useConnectBanner } from './useConnectBanner'
import { useNextSteps } from './useNextSteps'
import { useTrackBannerView } from './useTrackBannerView'

// FeaturesPage gives the list this id.
const FEATURES_LIST_ID = 'features-list'
const SETUP_PATH = '/getting-started'

type ConnectBannerProps = {
  environmentKey: string
  projectId: number
  // A flag of this project, for the next steps.
  featureId?: number
  // Whether that flag is on, so "Flip it" only shows while it's off.
  flagEnabled?: boolean
}

// Single_page users who left setup before connecting get one line that sends
// them back to it. Once connected: a calm "You're live" with what to try next,
// celebrated here only if setup didn't.
const ConnectBanner: FC<ConnectBannerProps> = ({
  environmentKey,
  featureId,
  flagEnabled,
  projectId,
}) => {
  const history = useHistory()
  const { dismiss, hideThisVisit, status, view } =
    useConnectBanner(environmentKey)
  const { canOpen, onNextStep } = useNextSteps({
    environmentKey,
    featureId,
    projectId,
  })
  const party = useCelebrateOnce(environmentKey, view === 'live')
  // Counts what was shown, not what was hidden.
  useTrackBannerView(view === 'none' ? 'none' : status)

  if (view === 'none') return null

  if (view === 'waiting') {
    return (
      <Banner
        type='warning'
        title='Your app isn’t connected yet'
        className='mb-4'
        action={
          <div className='d-flex align-items-center gap-2'>
            <Button
              size='small'
              theme='text'
              onClick={() => {
                trackConnectBannerAction('later')
                hideThisVisit()
              }}
            >
              I’ll connect later
            </Button>
            {/* Outline: Create feature stays the page's one primary action. */}
            <Button
              size='small'
              theme='outline'
              onClick={() => {
                trackConnectBannerAction('continue_setup')
                history.push(SETUP_PATH)
              }}
            >
              Continue setup
            </Button>
          </div>
        }
      >
        Finish setup in about 2 minutes. It picks up where you left off.
      </Banner>
    )
  }

  return (
    <>
      {party.celebrating && <Confetti onDone={party.stop} />}
      <Banner
        type='success'
        title='You’re live'
        className='mb-4'
        action={
          <IconButton
            variant='ghost'
            size='small'
            aria-label='Dismiss for this environment'
            onClick={() => {
              trackConnectBannerAction('dismiss')
              dismiss()
            }}
          >
            <Icon name='close' width={16} />
          </IconButton>
        }
      >
        <ConnectedBody
          canOpen={canOpen}
          showFlip={!flagEnabled}
          onFlip={() => {
            trackConnectBannerAction('next_step', 'flip')
            scrollToSection(FEATURES_LIST_ID)
          }}
          onNextStep={onNextStep}
        />
      </Banner>
    </>
  )
}

export default ConnectBanner
