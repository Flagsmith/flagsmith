import { useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import {
  dismissBanner,
  readBannerDismissed,
  readSnoozedUntil,
  storeSnoozedUntil,
} from 'components/connect/connectBannerStorage'
import type { Environment } from 'common/types/responses'
import {
  ConnectBannerView,
  getConnectBannerView,
  SNOOZE_MS,
} from './connectBannerView'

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
  const [snoozedUntil, setSnoozedUntil] = useState(() =>
    readSnoozedUntil(environment.id),
  )
  const [dismissed, setDismissed] = useState(() =>
    readBannerDismissed(environment.id),
  )

  return {
    dismiss: () => {
      dismissBanner(environment.id)
      setDismissed(true)
    },
    snooze: () => {
      const until = Date.now() + SNOOZE_MS
      storeSnoozedUntil(environment.id, until)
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
