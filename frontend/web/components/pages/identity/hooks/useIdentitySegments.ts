import { useState } from 'react'
import { skipToken } from '@reduxjs/toolkit/query'
import { useGetIdentitySegmentsQuery } from 'common/services/useIdentitySegment'
import useDebouncedSearch from 'common/useDebouncedSearch'

export const useIdentitySegments = (
  identityId: string,
  projectId: number | undefined,
) => {
  const [page, setPage] = useState(1)
  const { search, searchInput, setSearchInput } = useDebouncedSearch('')
  const { data, isError, isFetching } = useGetIdentitySegmentsQuery(
    projectId
      ? { identity: identityId, page, page_size: 10, projectId, q: search }
      : skipToken,
  )
  return {
    isError,
    isFetching,
    onPageChange: setPage,
    onSearchChange: setSearchInput,
    page,
    search: searchInput,
    segments: data,
  }
}
