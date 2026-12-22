import { OnboardingVariant } from 'common/types/responses'
import { FirstEvaluationStatus } from 'components/connect/hooks/readOnboardingStatus'

export type ConnectBannerStatus = 'none' | 'waiting' | 'connected'

type ConnectBannerInput = {
  variant: OnboardingVariant | null
  firstEvaluation: FirstEvaluationStatus
  isError: boolean
  dismissed: boolean
}

// Only the single_page arm sees it, and only once we know where the environment
// stands: loading or a failed request shows nothing. Dismissing ends it for good.
export const getConnectBannerStatus = ({
  dismissed,
  firstEvaluation,
  isError,
  variant,
}: ConnectBannerInput): ConnectBannerStatus => {
  if (
    variant !== 'single_page' ||
    isError ||
    dismissed ||
    firstEvaluation === 'unknown'
  ) {
    return 'none'
  }
  return firstEvaluation === 'connected' ? 'connected' : 'waiting'
}

export type ConnectBannerView = 'none' | 'waiting' | 'live'

// The live state shows for this many visits at most, so a success message
// never turns into furniture.
export const LIVE_VISITS = 2

type ConnectBannerViewInput = {
  status: ConnectBannerStatus
  // "I'll connect later" hides the reminder until the next visit.
  hiddenThisVisit: boolean
  // Visits that already showed the live state, this one excluded.
  liveVisits: number
}

export const getConnectBannerView = ({
  hiddenThisVisit,
  liveVisits,
  status,
}: ConnectBannerViewInput): ConnectBannerView => {
  if (status === 'waiting') return hiddenThisVisit ? 'none' : 'waiting'
  if (status === 'connected' && liveVisits < LIVE_VISITS) return 'live'
  return 'none'
}
