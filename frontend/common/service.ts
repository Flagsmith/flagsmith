import * as amplitude from '@amplitude/analytics-browser'
import {
  BaseQueryFn,
  createApi,
  FetchArgs,
  fetchBaseQuery,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react'

import { CreateApiOptions, FetchBaseQueryArgs } from '@reduxjs/toolkit/query'

import Project from './project'
import type { AppDispatch } from './store'

const getToken = (state: unknown): string | null => {
  if (typeof state !== 'object' || state === null || !('account' in state)) {
    return null
  }
  const account = state.account
  if (typeof account !== 'object' || account === null) return null
  return 'token' in account && typeof account.token === 'string'
    ? account.token
    : null
}

// Set by the session module, which imports this one.
type UnauthorisedHandler = (dispatch: AppDispatch) => void
let onUnauthorised: UnauthorisedHandler | null = null
export const setUnauthorisedHandler = (handler: UnauthorisedHandler) => {
  onUnauthorised = handler
}

const isExternal = (args: string | FetchArgs) => {
  const url = typeof args === 'string' ? args : args.url
  return /^https?:\/\//.test(url) && !url.startsWith(Project.api)
}

// A 401 from the API ends the session.
const withSessionEnd =
  (
    baseQuery: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError>,
  ): BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> =>
  async (args, api, extraOptions) => {
    const result = await baseQuery(args, api, extraOptions)
    if (result.error?.status === 401 && !isExternal(args)) {
      onUnauthorised?.(api.dispatch)
    }
    return result
  }

const baseApiOptions = (queryArgs?: Partial<FetchBaseQueryArgs>) => {
  const res: Pick<
    CreateApiOptions<any, any, any, any>,
    | 'baseQuery'
    | 'refetchOnReconnect'
    | 'refetchOnFocus'
    | 'extractRehydrationInfo'
  > = {
    baseQuery: withSessionEnd(
      fetchBaseQuery({
        baseUrl: Project.api,
        credentials: Project.cookieAuthEnabled ? 'include' : undefined,
        prepareHeaders: async (headers, { endpoint, getState }) => {
          if (
            endpoint !== 'register' &&
            endpoint !== 'createConfirmEmail' &&
            endpoint !== 'createResetPassword' &&
            endpoint !== 'createResendConfirmationEmail' &&
            endpoint !== 'createForgotPassword' &&
            endpoint !== 'activateAccount' &&
            endpoint !== 'resendActivationEmail'
          ) {
            const token = getToken(getState())
            // A request can bring its own, e.g. to another service's API.
            if (
              token &&
              !Project.cookieAuthEnabled &&
              !headers.has('Authorization')
            ) {
              headers.set('Authorization', `Token ${token}`)
            }
          }

          const deviceId = amplitude.getDeviceId()
          const sessionId = amplitude.getSessionId()
          const userId = amplitude.getUserId()
          if (deviceId || sessionId || userId) {
            const entries: string[] = []
            if (deviceId) entries.push(`amplitude.device_id=${deviceId}`)
            if (sessionId) entries.push(`amplitude.session_id=${sessionId}`)
            if (userId) entries.push(`amplitude.user_id=${userId}`)
            headers.set('baggage', entries.join(','))
          }

          return headers
        },
        ...queryArgs,
      }),
    ),

    refetchOnFocus: true,
    refetchOnReconnect: true,
  }
  return res
}

export const service = createApi({
  ...baseApiOptions(),
  endpoints: () => ({}),
  reducerPath: 'service',
})
