import { useEffect, useState } from 'react'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import {
  FirstEvaluationStatus,
  readOnboardingStatus,
  readSdkLabel,
} from './readOnboardingStatus'

const POLL_INTERVAL_MS = 5000

export type FirstEvaluation = {
  status: FirstEvaluationStatus
  // Null until the evaluation lands, or when Core can't tell the SDK.
  sdkLabel: string | null
  // This visit saw the environment waiting first, so it landed while open.
  connectedThisVisit: boolean
  isError: boolean
}

type UseFirstEvaluationArgs = {
  environmentKey: string
  skip?: boolean
}

type Landed = Pick<FirstEvaluation, 'sdkLabel' | 'connectedThisVisit'>

// Polls onboarding-status/ until Core reports the environment's first SDK
// evaluation, then stops.
export const useFirstEvaluation = ({
  environmentKey,
  skip = false,
}: UseFirstEvaluationArgs): FirstEvaluation => {
  // Kept in state, not read from `data`: the query is skipped once the
  // evaluation lands, and a skipped query has no data to read.
  const [landed, setLanded] = useState<Landed | null>(null)
  const [sawListening, setSawListening] = useState(false)
  const [mountedAt] = useState(Date.now)

  const { data, fulfilledTimeStamp, isError } =
    useGetEnvironmentOnboardingStatusQuery(
      { environmentKey },
      {
        pollingInterval: POLL_INTERVAL_MS,
        // Without it a cached "not evaluated" would read as unknown until the
        // first poll, five seconds in.
        refetchOnMountOrArgChange: true,
        skip: skip || !!landed || !environmentKey,
        skipPollingIfUnfocused: true, // pauses when hidden; visibilitychange, not blur
      },
    )

  const reading = readOnboardingStatus(data, fulfilledTimeStamp, mountedAt)
  const label = data?.first_evaluated_sdk_label
  const connected: Landed | null =
    landed ??
    (reading === 'connected'
      ? { connectedThisVisit: sawListening, sdkLabel: readSdkLabel(label) }
      : null)

  useEffect(() => {
    if (reading === 'listening') setSawListening(true)
    if (reading === 'connected' && !landed) {
      setLanded({
        connectedThisVisit: sawListening,
        sdkLabel: readSdkLabel(label),
      })
    }
  }, [reading, label, sawListening, landed])

  if (connected) return { ...connected, isError: false, status: 'connected' }
  return { connectedThisVisit: false, isError, sdkLabel: null, status: reading }
}
