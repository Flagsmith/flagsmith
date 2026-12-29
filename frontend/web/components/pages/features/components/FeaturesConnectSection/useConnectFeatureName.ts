import { skipToken } from '@reduxjs/toolkit/query'
import {
  ConnectFeatureStatus,
  getConnectFeatureName,
  getConnectFeatureQuery,
  getConnectFeatureStatus,
} from 'components/connect/connectSection'
import { useGetFeatureListQuery } from 'common/services/useProjectFlag'

export type ConnectFeatureName = {
  featureName: string
  status: ConnectFeatureStatus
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
    retry: refetch,
    status: getConnectFeatureStatus({ hasData: !!currentData, isError }),
  }
}
