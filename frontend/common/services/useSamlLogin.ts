import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

export const samlLoginService = service.injectEndpoints({
  endpoints: (builder) => ({
    createSamlLoginRequest: builder.mutation<
      Res['samlLoginRequest'],
      Req['createSamlLoginRequest']
    >({
      query: (query: Req['createSamlLoginRequest']) => ({
        body: {},
        method: 'POST',
        url: `auth/saml/${query.organisation}/request/`,
      }),
    }),
  }),
})

export const { useCreateSamlLoginRequestMutation } = samlLoginService
