import { fetchBaseQuery } from '@reduxjs/toolkit/query'
import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

// The SDK API authenticates with the environment key, so these calls skip the
// base query and its user token
const sdkQuery = fetchBaseQuery()

const getFromSdk = (
  url: string,
  environmentKey: string,
  params?: Record<string, string>,
) => ({ headers: { 'X-Environment-Key': environmentKey }, params, url })

export const sdkService = service.injectEndpoints({
  endpoints: (builder) => ({
    getSdkFlags: builder.query<Res['sdkFlags'], Req['getSdkFlags']>({
      queryFn: async (query, api) => {
        const res = await sdkQuery(
          getFromSdk(`${query.sdkUrl}flags/`, query.environmentKey),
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
          getFromSdk(`${query.sdkUrl}identities/`, query.environmentKey, {
            identifier: query.identifier,
          }),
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
