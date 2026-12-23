import React, { FC } from 'react'
import Banner from 'components/base/Banner'
import Button from 'components/base/forms/Button'
import Confetti from 'components/connect/Confetti'
import { useCelebrateOnce } from 'components/connect/hooks/useCelebrateOnce'
import ConnectedBody from './ConnectedBody'
import { trackConnectBannerAction } from './tracking'
import { useConnectBanner } from './useConnectBanner'
import { useNextSteps } from './useNextSteps'
import { useTrackBannerView } from './useTrackBannerView'
import { SDK_SETUP_ID } from 'components/pages/features/components/FeaturesSDKIntegration/FeaturesSDKIntegration'

type ConnectBannerProps = {
  environmentKey: string
  projectId: number
  // A flag of this project, for the next steps.
  featureId?: number
  featureName?: string
}

// Single_page users who left setup before connecting get one line that points
// to the connect section below. Once connected: a calm "You're live" with what to try next,
// celebrated here only if setup didn't.
// The connect section is on this page, so the banner points at it.
const scrollToSetup = () => {
  const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document
    .getElementById(SDK_SETUP_ID)
    ?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
}

const ConnectBanner: FC<ConnectBannerProps> = ({
  environmentKey,
  featureId,
  featureName,
  projectId,
}) => {
  const { dismiss, hideThisVisit, status, view } =
    useConnectBanner(environmentKey)
  const { canOpen, onNextStep } = useNextSteps({
    environmentKey,
    featureId,
    featureName,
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
                scrollToSetup()
              }}
            >
              Show me how
            </Button>
          </div>
        }
      >
        Add the SDK and run your app once. The steps are at the bottom of this
        page.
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
        dismissLabel='Dismiss for this environment'
        onDismiss={() => {
          trackConnectBannerAction('dismiss')
          dismiss()
        }}
      >
        <ConnectedBody canOpen={canOpen} onNextStep={onNextStep} />
      </Banner>
    </>
  )
}

export default ConnectBanner
