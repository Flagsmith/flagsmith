import { FeatureState, PagedResponse, Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'
import Utils from 'common/utils/utils'

const featureStatesUrl = (environmentId: string, identityId: string) =>
  `environments/${environmentId}/${Utils.getIdentitiesEndpoint()}/${identityId}/${Utils.getFeatureStatesEndpoint()}`

// An identity's overrides feed its own lists and the feature's overrides tab
// The feature list counts identity overrides, so it refreshes too.
const overrideTags = (identityId: string) => [
  { id: identityId, type: 'IdentityFeatureState' as const },
  { id: 'LIST', type: 'IdentityOverride' as const },
  'FeatureList' as const,
  'ProjectFlag' as const,
]

export const identityFeatureStateService = service
  .enhanceEndpoints({
    addTagTypes: [
      'IdentityFeatureState',
      'IdentityOverride',
      'FeatureList',
      'ProjectFlag',
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      createCloneIdentityFeatureStates: builder.mutation<
        Res['cloneidentityFeatureStates'],
        Req['createCloneIdentityFeatureStates']
      >({
        invalidatesTags: [{ type: 'IdentityFeatureState' }],
        query: (query: Req['createCloneIdentityFeatureStates']) => ({
          body: query.body,
          method: 'POST',
          url: `environments/${
            query.environment_id
          }/${Utils.getIdentitiesEndpoint()}/${
            query.identity_id
          }/${Utils.getFeatureStatesEndpoint()}/clone-from-given-identity/`,
        }),
      }),
      createIdentityFeatureState: builder.mutation<
        FeatureState,
        Req['createIdentityFeatureState']
      >({
        invalidatesTags: (_, _2, req) => overrideTags(req.identityId),
        query: ({ body, environmentId, identityId }) => ({
          body,
          method: 'POST',
          url: `${featureStatesUrl(environmentId, identityId)}/`,
        }),
      }),
      deleteIdentityFeatureState: builder.mutation<
        void,
        Req['deleteIdentityFeatureState']
      >({
        invalidatesTags: (_, _2, req) => overrideTags(req.identityId),
        query: ({ environmentId, featureStateId, identityId }) => ({
          method: 'DELETE',
          url: `${featureStatesUrl(
            environmentId,
            identityId,
          )}/${featureStateId}/`,
        }),
      }),
      getIdentityFeatureStates: builder.query<
        Res['identityOverrideStates'],
        Req['getIdentityFeatureStates']
      >({
        providesTags: (_, _2, req) => [
          { id: req.identityId, type: 'IdentityFeatureState' },
        ],
        query: ({ environmentId, identityId }) => ({
          url: `${featureStatesUrl(environmentId, identityId)}/`,
        }),
        // Edge returns a plain list, Core may page it
        transformResponse: (
          res: FeatureState[] | PagedResponse<FeatureState>,
        ) => (Array.isArray(res) ? res : res.results),
      }),
      getIdentityFeatureStatesAll: builder.query<
        Res['identityFeatureStates'],
        Req['getIdentityFeatureStatesAll']
      >({
        providesTags: (res, _, req) => [
          { id: req.user, type: 'IdentityFeatureState' },
        ],
        query: (query: Req['getIdentityFeatureStatesAll']) => ({
          url: `environments/${
            query.environment
          }/${Utils.getIdentitiesEndpoint()}/${
            query.user
          }/${Utils.getFeatureStatesEndpoint()}/all/`,
        }),
      }),
      updateIdentityFeatureState: builder.mutation<
        FeatureState,
        Req['updateIdentityFeatureState']
      >({
        invalidatesTags: (_, _2, req) => overrideTags(req.identityId),
        query: ({ body, environmentId, featureStateId, identityId }) => ({
          body,
          method: 'PUT',
          url: `${featureStatesUrl(
            environmentId,
            identityId,
          )}/${featureStateId}/`,
        }),
      }),
      // END OF ENDPOINTS
    }),
  })

export async function getIdentityFeatureStateAll(
  store: any,
  data: Req['getIdentityFeatureStatesAll'],
  options?: Parameters<
    typeof identityFeatureStateService.endpoints.getIdentityFeatureStatesAll.initiate
  >[1],
) {
  return store.dispatch(
    identityFeatureStateService.endpoints.getIdentityFeatureStatesAll.initiate(
      data,
      options,
    ),
  )
}

export async function createIdentityFeatureStates(
  store: any,
  data: Req['createCloneIdentityFeatureStates'],
  options?: Parameters<
    typeof identityFeatureStateService.endpoints.createCloneIdentityFeatureStates.initiate
  >[1],
) {
  return store.dispatch(
    identityFeatureStateService.endpoints.createCloneIdentityFeatureStates.initiate(
      data,
      options,
    ),
  )
}
// END OF FUNCTION_EXPORTS

export const {
  useCreateCloneIdentityFeatureStatesMutation,
  useCreateIdentityFeatureStateMutation,
  useDeleteIdentityFeatureStateMutation,
  useGetIdentityFeatureStatesAllQuery,
  useGetIdentityFeatureStatesQuery,
  useUpdateIdentityFeatureStateMutation,
  // END OF EXPORTS
} = identityFeatureStateService

/* Usage examples:
const { data, isLoading } = useGetIdentityFeatureStatesQuery({ id: 2 }, {}) //get hook
const [createIdentityFeatureStates, { isLoading, data, isSuccess }] = useCreateIdentityFeatureStatesMutation() //create hook
identityFeatureStateService.endpoints.getIdentityFeatureStatesAll.select({id: 2})(store.getState()) //access data from any function
*/
