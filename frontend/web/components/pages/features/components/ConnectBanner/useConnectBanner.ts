import { useEffect, useState } from 'react'
import { getStoredOnboardingVariant } from 'common/utils/onboardingEntry'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import { useFirstEvaluation } from 'components/connect/hooks/useFirstEvaluation'
import {
  ConnectBannerStatus,
  ConnectBannerView,
  getConnectBannerStatus,
  getConnectBannerView,
} from './connectBannerState'

const dismissedKey = (environmentKey: string) =>
  `connect_banner_dismissed_${environmentKey}`
const hiddenKey = (environmentKey: string) =>
  `connect_banner_hidden_${environmentKey}`
const liveVisitsKey = (environmentKey: string) =>
  `connect_banner_live_visits_${environmentKey}`
const countedKey = (environmentKey: string) =>
  `connect_banner_live_counted_${environmentKey}`

// A visit is a browser session: "later" and the live count both use it.
const readSession = (key: string) => {
  try {
    return sessionStorage.getItem(key) === 'true'
  } catch {
    return false
  }
}

const storeSession = (key: string) => {
  try {
    sessionStorage.setItem(key, 'true')
  } catch {
    // Storage blocked: it lasts until the page is left.
  }
}

export type ConnectBanner = {
  status: ConnectBannerStatus
  view: ConnectBannerView
  hideThisVisit: () => void
  dismiss: () => void
}

export const useConnectBanner = (environmentKey: string): ConnectBanner => {
  const variant = getStoredOnboardingVariant()
  const [dismissed, setDismissed] = useState(
    () => storageGet(dismissedKey(environmentKey)) === 'true',
  )
  const [hiddenThisVisit, setHiddenThisVisit] = useState(() =>
    readSession(hiddenKey(environmentKey)),
  )
  const [countedThisVisit] = useState(() =>
    readSession(countedKey(environmentKey)),
  )
  // Visits before this one, read once so counting this one keeps it showing.
  const [liveVisits] = useState(() => {
    const stored = Number(storageGet(liveVisitsKey(environmentKey))) || 0
    return countedThisVisit ? stored - 1 : stored
  })
  const { isError, status: firstEvaluation } = useFirstEvaluation({
    environmentKey,
    skip: variant !== 'single_page' || dismissed,
  })
  const status = getConnectBannerStatus({
    dismissed,
    firstEvaluation,
    isError,
    variant,
  })
  const view = getConnectBannerView({ hiddenThisVisit, liveVisits, status })

  useEffect(() => {
    if (view !== 'live' || countedThisVisit) return
    storageSet(liveVisitsKey(environmentKey), String(liveVisits + 1))
    storeSession(countedKey(environmentKey))
  }, [view, environmentKey, liveVisits, countedThisVisit])

  return {
    dismiss: () => {
      setDismissed(true)
      storageSet(dismissedKey(environmentKey), 'true')
    },
    hideThisVisit: () => {
      setHiddenThisVisit(true)
      storeSession(hiddenKey(environmentKey))
    },
    status,
    view,
  }
}
