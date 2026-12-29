import { useEffect, useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import { isEnvironmentConnected } from 'components/connect/connectSection'

const POLL_INTERVAL_MS = 5000

// Polls until this environment's first evaluation lands, then stops.
export const useEnvironmentConnected = (environmentKey: string): boolean => {
  // Keyed by environment, so switching to one not yet evaluated polls again.
  const [connectedKey, setConnectedKey] = useState<string | null>(null)
  const connected = connectedKey === environmentKey
  const { currentData } = useGetEnvironmentOnboardingStatusQuery(
    { environmentKey },
    {
      pollingInterval: connected ? 0 : POLL_INTERVAL_MS,
      skipPollingIfUnfocused: true,
    },
  )

  useEffect(() => {
    if (isEnvironmentConnected(currentData)) setConnectedKey(environmentKey)
  }, [currentData, environmentKey])

  return connected
}
