import { useEffect, useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import {
  getConnectionStatus,
  OnboardingConnectionStatus,
  readOnboardingStatus,
} from './readOnboardingStatus'

export type OnboardingConnection = {
  status: OnboardingConnectionStatus
  sdkLabel: string | null // null until the signal lands, or if unidentified
  // True when a poll saw no evaluation first, so it happened on this page.
  connectedOnPage: boolean
  retry: () => void
}

const POLL_INTERVAL_MS = 5000

const UNIDENTIFIED_SDK = 'unknown' // what Core sends for an unknown user agent

// Polls onboarding-status/ until Core reports the first SDK evaluation.
export const useOnboardingConnection = (
  environmentKey: string,
  isNewOrganisation: boolean,
): OnboardingConnection => {
  // Kept in state, not read from `data`: the query is skipped once the signal
  // lands, and a skipped query has no data to read.
  const [firstEvaluation, setFirstEvaluation] = useState<{
    sdkLabel: string | null
    connectedOnPage: boolean
  } | null>(null)
  const [sawListening, setSawListening] = useState(false)
  const [mountedAt] = useState(Date.now)

  const { data, fulfilledTimeStamp, isError, refetch } =
    useGetEnvironmentOnboardingStatusQuery(
      { environmentKey },
      {
        pollingInterval: POLL_INTERVAL_MS,
        skip: !!firstEvaluation || !environmentKey,
        skipPollingIfUnfocused: true, // pauses when hidden; visibilitychange, not blur
      },
    )

  useEffect(() => {
    const reading = readOnboardingStatus(data, fulfilledTimeStamp, mountedAt)
    if (reading === 'listening') {
      setSawListening(true)
    }
    if (reading !== 'connected') return
    const label = data?.first_evaluated_sdk_label
    setFirstEvaluation({
      connectedOnPage: sawListening,
      sdkLabel: label && label !== UNIDENTIFIED_SDK ? label : null,
    })
  }, [data, fulfilledTimeStamp, mountedAt, sawListening])

  return {
    connectedOnPage: firstEvaluation?.connectedOnPage ?? false,
    retry: refetch,
    sdkLabel: firstEvaluation?.sdkLabel ?? null,
    status: getConnectionStatus({
      connected: !!firstEvaluation,
      failed: isError,
      isNewOrganisation,
      sawListening,
    }),
  }
}
