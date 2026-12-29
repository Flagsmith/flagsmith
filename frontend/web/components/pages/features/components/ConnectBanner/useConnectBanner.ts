import { useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import type { Environment } from 'common/types/responses'
import {
  ConnectBannerView,
  getConnectBannerView,
  SNOOZE_MS,
} from './connectBannerView'

// Per environment, in localStorage, so they hold across reloads in this
// browser. Keyed by the environment id, which stays the same if its key
// is rotated. Renaming a key resets what users already chose.
const snoozedKey = (environmentId: number) =>
  `connect_banner_snoozed_until_${environmentId}`
const dismissedKey = (environmentId: number) =>
  `connect_banner_dismissed_${environmentId}`

export type ConnectBanner = {
  view: ConnectBannerView
  snooze: () => void
  dismiss: () => void
}

// The status refetches on window focus, so the banner turns to "You're live"
// when the user comes back from running their app. The page remounts the
// banner per environment, so the stored choices are read once.
export const useConnectBanner = (environment: Environment): ConnectBanner => {
  const { currentData, isError } = useGetEnvironmentOnboardingStatusQuery({
    environmentKey: environment.api_key,
  })
  const [snoozedUntil, setSnoozedUntil] = useState(
    () => Number(storageGet(snoozedKey(environment.id))) || null,
  )
  const [dismissed, setDismissed] = useState(
    () => storageGet(dismissedKey(environment.id)) === 'true',
  )

  return {
    dismiss: () => {
      storageSet(dismissedKey(environment.id), 'true')
      setDismissed(true)
    },
    snooze: () => {
      const until = Date.now() + SNOOZE_MS
      storageSet(snoozedKey(environment.id), String(until))
      setSnoozedUntil(until)
    },
    view: getConnectBannerView({
      dismissed,
      firstEvaluatedAt: currentData?.first_evaluated_at,
      isError,
      now: Date.now(),
      snoozedUntil,
    }),
  }
}
