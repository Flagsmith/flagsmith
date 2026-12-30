import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import type { Environment } from 'common/types/responses'
import { ConnectBannerView, getConnectBannerView } from './connectBannerView'

// The status refetches on window focus, so the reminder goes away when the
// user comes back from running their app.
export const useConnectBanner = (
  environment: Environment,
): ConnectBannerView => {
  const { currentData, isError } = useGetEnvironmentOnboardingStatusQuery({
    environmentKey: environment.api_key,
  })
  return getConnectBannerView({
    firstEvaluatedAt: currentData?.first_evaluated_at,
    isError,
  })
}
