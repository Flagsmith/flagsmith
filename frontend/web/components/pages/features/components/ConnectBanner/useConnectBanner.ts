import { useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import { getStoredOnboardingVariant } from 'common/utils/onboardingEntry'
import { storageGet, storageSet, storageRemove } from 'common/safeLocalStorage'
import { ConnectBannerState, getConnectBannerState } from './connectBannerState'

const POLL_INTERVAL_MS = 5000

const hiddenKey = (environmentKey: string) =>
  `connect_banner_hidden_${environmentKey}`

export type ConnectBanner = {
  state: ConnectBannerState
  hide: () => void
  show: () => void
}

export const useConnectBanner = (environmentKey: string): ConnectBanner => {
  const variant = getStoredOnboardingVariant()
  const [hidden, setHidden] = useState(
    () => storageGet(hiddenKey(environmentKey)) === 'true',
  )
  // Polling stops once the first evaluation lands. The query's own data can't
  // drive its options, so the landing is kept in state.
  const [evaluated, setEvaluated] = useState(false)
  const { data, isError } = useGetEnvironmentOnboardingStatusQuery(
    { environmentKey },
    {
      pollingInterval: evaluated ? 0 : POLL_INTERVAL_MS,
      skip: variant !== 'single_page' || !environmentKey,
      skipPollingIfUnfocused: true,
    },
  )
  if (data?.first_evaluated_at && !evaluated) setEvaluated(true)

  const setHiddenStored = (next: boolean) => {
    setHidden(next)
    if (next) storageSet(hiddenKey(environmentKey), 'true')
    else storageRemove(hiddenKey(environmentKey))
  }

  return {
    hide: () => setHiddenStored(true),
    show: () => setHiddenStored(false),
    state: getConnectBannerState({ hidden, isError, status: data, variant }),
  }
}
