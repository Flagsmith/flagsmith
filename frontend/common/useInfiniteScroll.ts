// RTK 2 stopped exporting the bare `UseQuery` hook type; `TypedUseQuery` is the
// public equivalent, taking the result and arg types rather than a definition.
import { TypedUseQuery } from '@reduxjs/toolkit/query/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { isCurrentPage, mergePagedResults } from './pagedResults'
import { PagedRequest } from './types/requests'
import { PagedResponse } from './types/responses'
import { SubscriptionOptions } from '@reduxjs/toolkit/query'
import useDebounce from './useDebounce'

const useInfiniteScroll = <
  REQ extends PagedRequest<{}>,
  RES extends PagedResponse<{}>,
>(
  useGetDataListQuery: TypedUseQuery<RES, REQ, any>,
  queryParameters: REQ,
  throttle = 500,
  queryOptions?: SubscriptionOptions & {
    skip?: boolean
    refetchOnMountOrArgChange?: boolean | number
  },
) => {
  const [localPage, setLocalPage] = useState(1)
  const [combinedData, setCombinedData] = useState<RES | null>(null)
  const [loadingCombinedData, setLoadingCombinedData] = useState(false)
  const [q, setQ] = useState('')
  const appliedPage = useRef<RES | null>(null)

  const queryResponse = useGetDataListQuery(
    {
      ...queryParameters,
      page: localPage,
      q,
    },
    queryOptions,
  )

  useEffect(() => {
    if (queryResponse.isError) {
      setLoadingCombinedData(false)
      return
    }
    // `data` keeps the previous argument while a new search is loading.
    // `currentData` is only the response for the argument requested now.
    const pageData = queryResponse.currentData
    if (
      !pageData ||
      !isCurrentPage(queryResponse.originalArgs, localPage, q) ||
      appliedPage.current === pageData
    ) {
      return
    }
    appliedPage.current = pageData
    setCombinedData((prev) => mergePagedResults(prev, pageData, localPage))
    setLoadingCombinedData(false)
  }, [
    localPage,
    q,
    queryResponse.currentData,
    queryResponse.isError,
    queryResponse.originalArgs,
  ])

  const searchItems = useDebounce((search: string) => {
    if (q !== search) {
      setLoadingCombinedData(true)
      // Drop pages loaded for the previous search so the menu cannot filter them locally.
      setCombinedData(null)
      appliedPage.current = null
    }
    setQ(search)
    setLocalPage(1)
  }, throttle)

  const refresh = useCallback(() => {
    queryResponse.refetch().then((newData) => {
      setCombinedData(newData as unknown as RES)
      setLocalPage(1)
    })
  }, [queryResponse])

  const loadMore = () => {
    if (combinedData?.next && !queryResponse.isFetching) {
      setLocalPage((page) => page + 1)
    }
  }

  return {
    data: combinedData,
    isFetching: queryResponse.isFetching,
    isLoading: queryResponse.isLoading,
    loadMore,
    loadingCombinedData,
    // refetchData,
    refresh,
    response: queryResponse,
    searchItems,
  }
}

export default useInfiniteScroll
/*  Usage example:
const {data, isLoading, searchItems, loadMore} =
useInfiniteScroll<Req['getX'], Res['x']>(useGetXQuery, { page_size:10, otherParam:"test" })
*/
