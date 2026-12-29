import { skipToken } from '@reduxjs/toolkit/query'
import { getStoredOnboardingVariant } from 'common/utils/onboardingEntry'
import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import { isSetupPending } from 'components/connect/connectSection'

// True until the environment's first evaluation, for new_flow only. Shares the
// connect banner's request.
export const useSetupPending = (
  environmentKey: string | undefined,
): boolean => {
  const enabled = getStoredOnboardingVariant() === 'new_flow'
  const { currentData } = useGetEnvironmentOnboardingStatusQuery(
    enabled && environmentKey ? { environmentKey } : skipToken,
  )
  return isSetupPending(currentData)
}
