import { skipToken } from '@reduxjs/toolkit/query'
import {
  getConnectFeatureName,
  getConnectFeatureQuery,
} from 'components/connect/connectSection'
import { useGetFeatureListQuery } from 'common/services/useProjectFlag'

export type ConnectFeatureName = {
  featureName: string
  isLoading: boolean
  isError: boolean
  retry: () => void
}

export const useConnectFeatureName = (
  projectId: number,
  environmentId: number | undefined,
): ConnectFeatureName => {
  const { currentData, isError, refetch } = useGetFeatureListQuery(
    environmentId === undefined
      ? skipToken
      : getConnectFeatureQuery(projectId, environmentId),
  )
  return {
    featureName: getConnectFeatureName(currentData?.results ?? []),
    isError: isError && !currentData,
    isLoading: environmentId === undefined || (!currentData && !isError),
    retry: refetch,
  }
}
