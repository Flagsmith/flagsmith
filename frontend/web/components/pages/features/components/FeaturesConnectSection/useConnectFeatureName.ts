import { skipToken } from '@reduxjs/toolkit/query'
import { getConnectFeatureName } from 'components/connect/connectSection'
import { useGetFeatureListQuery } from 'common/services/useProjectFlag'

// The project's oldest flag, usually the one setup created, so the snippets
// don't change with the list's search, sort or page.
export const useConnectFeatureName = (
  projectId: number,
  environmentId: number | undefined,
): { featureName: string; isLoading: boolean } => {
  const { data, isLoading } = useGetFeatureListQuery(
    environmentId === undefined
      ? skipToken
      : {
          environmentId: String(environmentId),
          is_archived: false,
          page_size: 1,
          projectId,
          sort_direction: 'ASC',
          sort_field: 'created_date',
        },
  )
  return {
    featureName: getConnectFeatureName(data?.results ?? []),
    isLoading: environmentId === undefined || isLoading,
  }
}
