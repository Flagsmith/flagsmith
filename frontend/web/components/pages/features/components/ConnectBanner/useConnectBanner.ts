import { useState } from 'react'
import { getStoredOnboardingVariant } from 'common/utils/onboardingEntry'
import { storageGet, storageSet, storageRemove } from 'common/safeLocalStorage'
import { useFirstEvaluation } from 'components/connect/hooks/useFirstEvaluation'
import { ConnectBannerView, getConnectBannerView } from './connectBannerState'

const collapsedKey = (environmentKey: string) =>
  `connect_banner_collapsed_${environmentKey}`
const dismissedKey = (environmentKey: string) =>
  `connect_banner_dismissed_${environmentKey}`

const storeFlag = (key: string, value: boolean) => {
  if (value) storageSet(key, 'true')
  else storageRemove(key)
}

export type ConnectBanner = ConnectBannerView & {
  setCollapsed: (collapsed: boolean) => void
  dismiss: () => void
}

export const useConnectBanner = (environmentKey: string): ConnectBanner => {
  const variant = getStoredOnboardingVariant()
  const [collapsed, setCollapsedState] = useState(
    () => storageGet(collapsedKey(environmentKey)) === 'true',
  )
  const [dismissed, setDismissed] = useState(
    () => storageGet(dismissedKey(environmentKey)) === 'true',
  )
  const { connectedThisVisit, isError, status } = useFirstEvaluation({
    environmentKey,
    skip: variant !== 'single_page' || dismissed,
  })
  // Landing while they watch: open it so the success is seen.
  const [openedOnLanding, setOpenedOnLanding] = useState(false)
  if (connectedThisVisit && !openedOnLanding) {
    setOpenedOnLanding(true)
    setCollapsedState(false)
  }

  return {
    ...getConnectBannerView({
      collapsed,
      connectedThisVisit,
      dismissed,
      firstEvaluation: status,
      isError,
      variant,
    }),
    dismiss: () => {
      setDismissed(true)
      storeFlag(dismissedKey(environmentKey), true)
    },
    setCollapsed: (next: boolean) => {
      setCollapsedState(next)
      storeFlag(collapsedKey(environmentKey), next)
    },
  }
}
