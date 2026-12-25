import { fetchBaseQuery } from '@reduxjs/toolkit/query'
import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

// The SDK API authenticates with the environment key, so these calls skip the
// base query and its user token
const sdkQuery = fetchBaseQuery()

export const sdkService = service.injectEndpoints({
  endpoints: (builder) => ({
    getSdkFlags: builder.query<Res['sdkFlags'], Req['getSdkFlags']>({
      queryFn: async (query, api) => {
        const res = await sdkQuery(
          {
            headers: { 'X-Environment-Key': query.environmentKey },
            url: `${query.sdkUrl}flags/`,
          },
          api,
          {},
        )
        if (res.error) return { error: res.error }
        return { data: res.data as Res['sdkFlags'] }
      },
    }),
    getSdkIdentity: builder.query<Res['sdkIdentity'], Req['getSdkIdentity']>({
      queryFn: async (query, api) => {
        const res = await sdkQuery(
          {
            headers: { 'X-Environment-Key': query.environmentKey },
            params: { identifier: query.identifier },
            url: `${query.sdkUrl}identities/`,
          },
          api,
          {},
        )
        if (res.error) return { error: res.error }
        return { data: res.data as Res['sdkIdentity'] }
      },
    }),
  }),
})

export const { useLazyGetSdkFlagsQuery, useLazyGetSdkIdentityQuery } =
  sdkService
