import { OnboardingVariant } from 'common/types/responses'
import { AccordionTone } from 'components/base/Accordion'
import { FirstEvaluationStatus } from 'components/connect/hooks/readOnboardingStatus'

export type ConnectBannerStatus = 'none' | 'waiting' | 'connected'

export type ConnectBannerView = {
  status: ConnectBannerStatus
  collapsed: boolean
  // The first evaluation landed while the page was open.
  justEvaluated: boolean
}

type ConnectBannerInput = {
  variant: OnboardingVariant | null
  firstEvaluation: FirstEvaluationStatus
  isError: boolean
  collapsed: boolean
  dismissed: boolean
  // The first evaluation landed while the page was open.
  connectedThisVisit: boolean
}

const NONE: ConnectBannerView = {
  collapsed: false,
  justEvaluated: false,
  status: 'none',
}

// Only the single_page arm sees it, and only once we know where the environment
// stands: loading or a failed request shows nothing. Dismissing ends it for good.
export const getConnectBannerView = ({
  collapsed,
  connectedThisVisit,
  dismissed,
  firstEvaluation,
  isError,
  variant,
}: ConnectBannerInput): ConnectBannerView => {
  if (
    variant !== 'single_page' ||
    isError ||
    dismissed ||
    firstEvaluation === 'unknown'
  ) {
    return NONE
  }
  const connected = firstEvaluation === 'connected'
  return {
    collapsed,
    justEvaluated: connected && connectedThisVisit,
    status: connected ? 'connected' : 'waiting',
  }
}

// The collapsed strip keeps it too, so the state reads at a glance.
export const getConnectBannerTone = (
  status: Exclude<ConnectBannerStatus, 'none'>,
): AccordionTone => (status === 'connected' ? 'success' : 'warning')

export const getCurlCommand = (environmentKey: string, sdkUrl: string) =>
  `curl -H "X-Environment-Key: ${environmentKey}" ${sdkUrl}flags/`
