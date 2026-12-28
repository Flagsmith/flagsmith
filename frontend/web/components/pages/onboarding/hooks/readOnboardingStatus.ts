import { Res } from 'common/types/responses'

export type OnboardingStatusReading = 'connected' | 'listening' | 'unknown'
// checking: the first poll of this visit hasn't answered yet.
export type OnboardingConnectionStatus = 'checking' | 'listening' | 'connected'

// A "not evaluated yet" counts only when fetched during this visit: RTK Query
// can serve a cached one from an earlier visit on remount.
export const readOnboardingStatus = (
  data: Res['environmentOnboardingStatus'] | undefined,
  fetchedAt: number | undefined,
  mountedAt: number,
): OnboardingStatusReading => {
  if (!data) return 'unknown'
  if (data.first_evaluated_at) return 'connected'
  return fetchedAt !== undefined && fetchedAt >= mountedAt
    ? 'listening'
    : 'unknown'
}

// A new organisation can't have been evaluated yet, so there's nothing to wait
// for while setup creates it.
export const getConnectionStatus = ({
  connected,
  isNewOrganisation,
  sawListening,
}: {
  connected: boolean
  isNewOrganisation: boolean
  sawListening: boolean
}): OnboardingConnectionStatus => {
  if (connected) return 'connected'
  return sawListening || isNewOrganisation ? 'listening' : 'checking'
}
