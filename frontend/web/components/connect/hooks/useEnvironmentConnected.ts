import { useGetEnvironmentOnboardingStatusQuery } from 'common/services/useEnvironmentOnboardingStatus'
import { isEnvironmentConnected } from 'components/connect/connectSection'

// Refetched on window focus, so it updates when the user comes back from running their app.
export const useEnvironmentConnected = (environmentKey: string): boolean => {
  const { currentData } = useGetEnvironmentOnboardingStatusQuery({
    environmentKey,
  })
  return isEnvironmentConnected(currentData)
}
