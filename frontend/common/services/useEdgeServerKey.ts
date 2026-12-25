import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'

export const edgeServerKeyService = service
  .enhanceEndpoints({ addTagTypes: ['EdgeServerKey'] })
  .injectEndpoints({
    endpoints: (builder) => ({
      createEdgeServerKey: builder.mutation<
        Res['edgeServerKeyCreated'],
        Req['createEdgeServerKey']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'EdgeServerKey' }],
        query: (query: Req['createEdgeServerKey']) => ({
          body: query.body,
          method: 'POST',
          url: `organisations/${query.organisation_id}/edge-proxy/keys/`,
        }),
      }),
      deleteEdgeServerKey: builder.mutation<void, Req['deleteEdgeServerKey']>({
        invalidatesTags: [{ id: 'LIST', type: 'EdgeServerKey' }],
        query: (query: Req['deleteEdgeServerKey']) => ({
          method: 'DELETE',
          url: `organisations/${query.organisation_id}/edge-proxy/keys/${query.prefix}/`,
        }),
      }),
      getEdgeServerKeys: builder.query<
        Res['edgeServerKeys'],
        Req['getEdgeServerKeys']
      >({
        providesTags: [{ id: 'LIST', type: 'EdgeServerKey' }],
        query: (query: Req['getEdgeServerKeys']) => ({
          url: `organisations/${query.organisation_id}/edge-proxy/keys/`,
        }),
      }),
      updateEdgeServerKey: builder.mutation<
        Res['edgeServerKey'],
        Req['updateEdgeServerKey']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'EdgeServerKey' }],
        query: (query: Req['updateEdgeServerKey']) => ({
          body: query.body,
          method: 'PATCH',
          url: `organisations/${query.organisation_id}/edge-proxy/keys/${query.prefix}/`,
        }),
      }),
      // END OF ENDPOINTS
    }),
  })

export const {
  useCreateEdgeServerKeyMutation,
  useDeleteEdgeServerKeyMutation,
  useGetEdgeServerKeysQuery,
  useUpdateEdgeServerKeyMutation,
  // END OF EXPORTS
} = edgeServerKeyService
