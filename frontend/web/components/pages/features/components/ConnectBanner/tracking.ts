import Constants from 'common/constants'
import API from 'project/api'
import { NextStep } from 'components/connect/nextSteps'
import { ConnectBannerStatus } from './connectBannerState'

export type ConnectBannerAction =
  | 'add_sdk'
  | 'ai'
  | 'curl'
  | 'expand'
  | 'collapse'
  | 'dismiss'
  | 'next_step'

export type ConnectBannerStep = NextStep | 'flip'

export const trackConnectBannerAction = (
  action: ConnectBannerAction,
  step?: ConnectBannerStep,
) =>
  API.trackEvent({
    ...Constants.events.ONBOARDING_CONNECT_BANNER_ACTION,
    extra: step ? { action, step } : { action },
  })

export const trackConnectBannerViewed = (
  state: Exclude<ConnectBannerStatus, 'none'>,
) =>
  API.trackEvent({
    ...Constants.events.ONBOARDING_CONNECT_BANNER_VIEWED,
    extra: { state },
  })
