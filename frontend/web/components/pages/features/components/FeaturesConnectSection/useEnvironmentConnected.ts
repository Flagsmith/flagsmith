import { useEffect, useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import { isEnvironmentConnected } from 'components/connect/connectSection'

const POLL_INTERVAL_MS = 5000

// Polls until the app's first evaluation lands, then stops.
export const useEnvironmentConnected = (environmentKey: string): boolean => {
  const [connected, setConnected] = useState(false)
  const { data } = useGetEnvironmentOnboardingStatusQuery(
    { environmentKey },
    {
      pollingInterval: connected ? 0 : POLL_INTERVAL_MS,
      skipPollingIfUnfocused: true,
    },
  )

  useEffect(() => {
    if (isEnvironmentConnected(data)) setConnected(true)
  }, [data])

  return connected
}
