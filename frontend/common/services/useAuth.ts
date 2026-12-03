import { Account, Organisation, Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'
import Project from 'common/project'

// The session endpoints: login, signup, 2FA and organisation membership.
// The session module calls them; nothing caches them.
export const authService = service
  .enhanceEndpoints({ addTagTypes: ['Organisation'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      confirmPasswordReset: builder.mutation<void, Req['confirmPasswordReset']>(
        {
          query: (body) => ({
            body,
            method: 'POST',
            url: `auth/users/reset_password_confirm/`,
          }),
        },
      ),
      confirmTwoFactor: builder.mutation<
        Res['twoFactorConfirmation'],
        Req['confirmTwoFactor']
      >({
        query: (body) => ({
          body,
          method: 'POST',
          url: `auth/app/activate/confirm/`,
        }),
      }),
      // Named for prepareHeaders, which sends these without a token.
      createForgotPassword: builder.mutation<void, Req['createForgotPassword']>(
        {
          query: (body) => ({
            body,
            method: 'POST',
            url: `auth/users/reset_password/`,
          }),
        },
      ),
      createHostedPage: builder.mutation<unknown, Req['createHostedPage']>({
        query: ({ organisationId, plan_id }) => ({
          body: { plan_id },
          method: 'POST',
          url: `organisations/${organisationId}/get-hosted-page-url-for-subscription-upgrade/`,
        }),
      }),
      createOrganisation: builder.mutation<
        Organisation,
        Req['createOrganisation']
      >({
        query: (body) => ({ body, method: 'POST', url: `organisations/` }),
      }),
      createSamlLoginRequest: builder.mutation<
        Res['samlLoginRequest'],
        Req['createSamlLoginRequest']
      >({
        query: ({ name }) => ({
          body: {},
          method: 'POST',
          url: `auth/saml/${name}/request/`,
        }),
      }),
      deleteAuthToken: builder.mutation<void, void>({
        query: () => ({ method: 'DELETE', url: `auth/token/` }),
      }),
      disableTwoFactor: builder.mutation<void, void>({
        query: () => ({
          body: {},
          method: 'POST',
          url: `auth/app/deactivate/`,
        }),
      }),
      enableTwoFactor: builder.mutation<Res['twoFactorSetup'], void>({
        query: () => ({ body: {}, method: 'POST', url: `auth/app/activate/` }),
      }),
      getCurrentAccount: builder.query<Account, void>({
        query: () => ({ url: `auth/users/me/` }),
      }),
      getMfaActiveMethods: builder.query<Res['mfaActiveMethods'], void>({
        query: () => ({ url: `auth/mfa/user-active-methods/` }),
      }),
      joinOrganisation: builder.mutation<Organisation, Req['joinOrganisation']>(
        {
          query: ({ id, viaLink }) => ({
            body: {},
            method: 'POST',
            url: viaLink ? `users/join/link/${id}/` : `users/join/${id}/`,
          }),
        },
      ),
      login: builder.mutation<Res['authToken'], Req['login']>({
        query: (body) => ({ body, method: 'POST', url: `auth/login/` }),
      }),
      loginWithCode: builder.mutation<Res['authToken'], Req['loginWithCode']>({
        query: (body) => ({ body, method: 'POST', url: `auth/login/code/` }),
      }),
      logout: builder.mutation<void, void>({
        query: () => ({ body: {}, method: 'POST', url: `auth/logout/` }),
      }),
      oauthLogin: builder.mutation<Res['authToken'], Req['oauthLogin']>({
        query: ({ body, type }) => ({
          body,
          method: 'POST',
          url: type === 'saml' ? `auth/saml/login/` : `auth/oauth/${type}/`,
        }),
      }),
      register: builder.mutation<Res['registeredUser'], Req['registerUser']>({
        query: ({ body, isE2E }) => ({
          body,
          // Lets the API activate E2E signups inline: there is no mailbox.
          headers: isE2E ? { 'X-E2E-Test-Auth-Token': Project.e2eToken } : {},
          method: 'POST',
          url: `auth/users/`,
        }),
      }),
      updatePassword: builder.mutation<void, Req['updatePassword']>({
        query: (body) => ({
          body,
          method: 'POST',
          url: `auth/users/set_password/`,
        }),
      }),
      updateSubscription: builder.mutation<
        Organisation,
        Req['updateSubscription']
      >({
        // The organisation's plan changes.
        invalidatesTags: [{ id: 'LIST', type: 'Organisation' }],
        query: ({ hosted_page_id, organisationId }) => ({
          body: { hosted_page_id },
          method: 'POST',
          url: `organisations/${organisationId}/update-subscription/`,
        }),
      }),
    }),
  })

export const {
  useCreateForgotPasswordMutation,
  useCreateHostedPageMutation,
  useCreateSamlLoginRequestMutation,
  useDeleteAuthTokenMutation,
  useUpdatePasswordMutation,
} = authService
