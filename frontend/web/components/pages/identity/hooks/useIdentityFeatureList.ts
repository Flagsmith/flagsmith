import { useHistory } from 'react-router-dom'
import { useFeatureListWithApiKey } from 'common/hooks/useFeatureListWithApiKey'
import { useFeatureFilters } from 'components/pages/features/hooks/useFeatureFilters'

// The project's features, filtered and paged, with this identity's overrides
export const useIdentityFeatureList = (
  environmentId: string,
  projectId: number | undefined,
  identityId: string,
) => {
  const history = useHistory()
  const { filters, goToPage, handleFilterChange, page } =
    useFeatureFilters(history)
  const { data, isError, isFetching } = useFeatureListWithApiKey(
    filters,
    page,
    environmentId,
    projectId,
    identityId,
  )
  return {
    featureList: data,
    filters,
    goToPage,
    isError,
    isFetching,
    onFilterChange: handleFilterChange,
    page,
  }
}
