import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'

import { CreateApiOptions, FetchBaseQueryArgs } from '@reduxjs/toolkit/query'
import { StoreStateType } from './store'

import Project from './project'
import _data from './data/base/_data'
import { getAmplitudeBaggage } from './utils/amplitudeBaggage'
import { joinBaggage } from './utils/automaticBaggage'

const baseApiOptions = (queryArgs?: Partial<FetchBaseQueryArgs>) => {
  const res: Pick<
    CreateApiOptions<any, any, any, any>,
    | 'baseQuery'
    | 'refetchOnReconnect'
    | 'refetchOnFocus'
    | 'extractRehydrationInfo'
  > = {
    baseQuery: fetchBaseQuery({
      baseUrl: Project.api,
      credentials: Project.cookieAuthEnabled ? 'include' : undefined,
      prepareHeaders: async (headers, { endpoint, getState }) => {
        // eslint-disable-next-line @typescript-eslint/no-unused-vars
        const state = getState() as StoreStateType
        if (
          endpoint !== 'register' &&
          endpoint !== 'createConfirmEmail' &&
          endpoint !== 'createResetPassword' &&
          endpoint !== 'createResendConfirmationEmail' &&
          endpoint !== 'createForgotPassword' &&
          endpoint !== 'activateAccount' &&
          endpoint !== 'resendActivationEmail'
        ) {
          try {
            const token = _data.token
            if (token && !Project.cookieAuthEnabled) {
              headers.set('Authorization', `Token ${token}`)
            }
          } catch (e) {}
        }

        const baggage = joinBaggage(
          getAmplitudeBaggage(),
          headers.get('baggage'),
        )
        if (baggage) {
          headers.set('baggage', baggage)
        }

        return headers
      },
      ...queryArgs,
    }),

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
