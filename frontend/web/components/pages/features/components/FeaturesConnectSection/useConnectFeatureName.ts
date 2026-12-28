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
  const { data, isError, isLoading, refetch } = useGetFeatureListQuery(
    environmentId === undefined
      ? skipToken
      : getConnectFeatureQuery(projectId, environmentId),
  )
  return {
    featureName: getConnectFeatureName(data?.results ?? []),
    isError: isError && !data,
    isLoading: environmentId === undefined || isLoading,
    retry: refetch,
  }
}
