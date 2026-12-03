import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

export const masterApiKeyService = service
  .enhanceEndpoints({ addTagTypes: ['MasterApiKey'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      createMasterApiKey: builder.mutation<
        Res['createdMasterApiKey'],
        Req['createMasterApiKey']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'MasterApiKey' }],
        query: ({ body, organisationId }) => ({
          body,
          method: 'POST',
          url: `organisations/${organisationId}/master-api-keys/`,
        }),
      }),
      deleteMasterApiKey: builder.mutation<void, Req['deleteMasterApiKey']>({
        invalidatesTags: [{ id: 'LIST', type: 'MasterApiKey' }],
        query: ({ organisationId, prefix }) => ({
          method: 'DELETE',
          url: `organisations/${organisationId}/master-api-keys/${prefix}/`,
        }),
      }),
      getMasterApiKeys: builder.query<
        Res['masterApiKeys'],
        Req['getMasterApiKeys']
      >({
        providesTags: [{ id: 'LIST', type: 'MasterApiKey' }],
        query: ({ organisationId }) => ({
          url: `organisations/${organisationId}/master-api-keys/`,
        }),
      }),
    }),
  })

export const {
  useCreateMasterApiKeyMutation,
  useDeleteMasterApiKeyMutation,
  useGetMasterApiKeysQuery,
} = masterApiKeyService
