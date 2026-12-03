import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

const integrationListUrl = ({
  environmentApiKey,
  integrationId,
  organisationId,
  projectId,
}: {
  integrationId: string
  environmentApiKey?: string
  projectId?: string
  organisationId?: string
}) => {
  if (organisationId) {
    return `organisations/${organisationId}/integrations/${integrationId}/`
  }
  if (environmentApiKey) {
    return `environments/${environmentApiKey}/integrations/${integrationId}/`
  }
  return `projects/${projectId}/integrations/${integrationId}/`
}

const integrationTag = ({
  environmentApiKey,
  integrationId,
  organisationId,
  projectId,
}: {
  integrationId: string
  environmentApiKey?: string
  projectId?: string
  organisationId?: string
}) => ({
  id: `${integrationId}:${organisationId ?? ''}:${projectId ?? ''}:${
    environmentApiKey ?? ''
  }`,
  type: 'Integration' as const,
})

export const integrationService = service
  .enhanceEndpoints({ addTagTypes: ['Integration'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      createIntegration: builder.mutation<
        Res['integration'][number],
        Req['createIntegration']
      >({
        invalidatesTags: (_res, err, args) =>
          err ? [] : [integrationTag(args)],
        query: ({ body, ...args }) => ({
          body,
          method: 'POST',
          url: integrationListUrl(args),
        }),
      }),
      deleteIntegration: builder.mutation<void, Req['deleteIntegration']>({
        invalidatesTags: (_res, err, args) =>
          err ? [] : [integrationTag(args)],
        query: ({ id, ...args }) => ({
          method: 'DELETE',
          url: `${integrationListUrl(args)}${id}/`,
        }),
      }),
      getIntegration: builder.query<Res['integration'], Req['getIntegration']>({
        providesTags: (_res, _err, args) => [integrationTag(args)],
        query: (args) => ({ url: integrationListUrl(args) }),
      }),
      getIntegrationSignature: builder.query<
        Res['integrationSignature'],
        Req['getIntegrationSignature']
      >({
        query: ({ redirect_url, ...args }) => ({
          params: { redirect_url },
          url: `${integrationListUrl(args)}signature/`,
        }),
      }),
      getSlackChannels: builder.query<
        Res['slackChannels'],
        Req['getSlackChannels']
      >({
        query: ({ environmentApiKey }) => ({
          url: `environments/${environmentApiKey}/integrations/slack-channels?limit=1000`,
        }),
      }),
      updateIntegration: builder.mutation<
        Res['integration'][number],
        Req['updateIntegration']
      >({
        invalidatesTags: (_res, err, args) =>
          err ? [] : [integrationTag(args)],
        query: ({ body, id, ...args }) => ({
          body,
          method: 'PUT',
          url: `${integrationListUrl(args)}${id}/`,
        }),
      }),
      // END OF ENDPOINTS
    }),
  })

export const {
  useCreateIntegrationMutation,
  useDeleteIntegrationMutation,
  useGetIntegrationQuery,
  useLazyGetIntegrationSignatureQuery,
  useLazyGetSlackChannelsQuery,
  useUpdateIntegrationMutation,
  // END OF EXPORTS
} = integrationService
