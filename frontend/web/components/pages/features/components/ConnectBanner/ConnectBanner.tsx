import React, { FC, useEffect, useRef } from 'react'
import Banner from 'components/base/Banner'
import Chip from 'components/base/Chip'
import Button from 'components/base/forms/Button'
import Constants from 'common/constants'
import API from 'project/api'
import { SDK_SETUP_ID } from 'components/pages/features/components/FeaturesSDKIntegration'
import { useConnectBanner } from './useConnectBanner'

type ConnectBannerAction = 'add_sdk' | 'hide' | 'show'

type ConnectBannerProps = {
  environmentKey: string
}

const trackAction = (action: ConnectBannerAction) =>
  API.trackEvent({
    ...Constants.events.ONBOARDING_CONNECT_BANNER_ACTION,
    extra: { action },
  })

const scrollToSdkSetup = () => {
  const reduceMotion = window.matchMedia(
    '(prefers-reduced-motion: reduce)',
  ).matches
  document
    .getElementById(SDK_SETUP_ID)
    ?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
}

// Keeps asking single_page users for a first evaluation after they leave
// onboarding, until their app connects.
const ConnectBanner: FC<ConnectBannerProps> = ({ environmentKey }) => {
  const { hide, show, state } = useConnectBanner(environmentKey)

  const trackedView = useRef(false)
  useEffect(() => {
    if (state !== 'banner' || trackedView.current) return
    trackedView.current = true
    API.trackEvent(Constants.events.ONBOARDING_CONNECT_BANNER_VIEWED)
  }, [state])

  if (state === 'none') return null

  if (state === 'strip') {
    return (
      <Banner
        className='mb-4'
        action={
          <Button
            theme='text'
            size='small'
            onClick={() => {
              trackAction('show')
              show()
            }}
          >
            Show
          </Button>
        }
      >
        Your app isn’t connected to this environment yet.
      </Banner>
    )
  }

  return (
    <Banner
      className='mb-4'
      title={
        <span className='d-inline-flex align-items-center gap-2'>
          Connect your app
          <Chip variant='warning' size='sm'>
            Waiting for your first evaluation
          </Chip>
        </span>
      }
      action={
        <div className='d-flex align-items-center gap-2'>
          <Button
            size='small'
            onClick={() => {
              trackAction('add_sdk')
              scrollToSdkSetup()
            }}
          >
            Add the SDK
          </Button>
          <Button
            theme='text'
            size='small'
            onClick={() => {
              trackAction('hide')
              hide()
            }}
          >
            Hide
          </Button>
        </div>
      }
    >
      Install an SDK so your app can read your flags. This updates on its own
      once it does.
    </Banner>
  )
}

export default ConnectBanner
