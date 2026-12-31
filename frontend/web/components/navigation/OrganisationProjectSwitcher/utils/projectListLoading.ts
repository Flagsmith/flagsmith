// The projects query is skipped until the organisation is known, which reports
// neither loading nor error, and while it refetches for another organisation
// there is no current data yet. Both are still loading.
export const isProjectListLoading = ({
  hasCurrentData,
  isFetching,
  organisationId,
}: {
  organisationId: number | undefined
  isFetching: boolean
  hasCurrentData: boolean
}): boolean => !organisationId || (isFetching && !hasCurrentData)
