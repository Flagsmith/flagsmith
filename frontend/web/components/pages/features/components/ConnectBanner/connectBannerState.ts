import { OnboardingVariant, Res } from 'common/types/responses'

export type ConnectBannerState = 'none' | 'banner' | 'strip'

type ConnectBannerInput = {
  variant: OnboardingVariant | null
  status: Res['environmentOnboardingStatus'] | undefined
  isError: boolean
  hidden: boolean
}

// Only the single_page arm sees it, and only once we know the environment has
// not been evaluated: loading or a failed request shows nothing.
export const getConnectBannerState = ({
  hidden,
  isError,
  status,
  variant,
}: ConnectBannerInput): ConnectBannerState => {
  if (variant !== 'single_page' || isError || !status) return 'none'
  if (status.first_evaluated_at) return 'none'
  return hidden ? 'strip' : 'banner'
}
