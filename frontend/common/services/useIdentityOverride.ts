import { service } from 'common/service'
import { Req } from 'common/types/requests'
import {
  EdgeIdentityOverrideItem,
  FeatureState,
  IdentityOverride,
  PagedResponse,
  Res,
} from 'common/types/responses'
import Utils from 'common/utils/utils'

export const identityOverrideService = service
  .enhanceEndpoints({
    addTagTypes: ['IdentityOverride', 'FeatureList', 'ProjectFlag'],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      createIdentityOverride: builder.mutation<
        FeatureState,
        Req['createIdentityOverride']
      >({
        // The feature list counts identity overrides.
        invalidatesTags: [
          { id: 'LIST', type: 'IdentityOverride' },
          'FeatureList',
          'ProjectFlag',
        ],
        query: ({
          enabled,
          environmentId,
          feature_state_value,
          featureId,
          identityId,
        }) => ({
          body: {
            enabled,
            feature: featureId,
            feature_state_value: feature_state_value ?? null,
          },
          method: 'POST',
          url: `environments/${environmentId}/${Utils.getIdentitiesEndpoint()}/${identityId}/${Utils.getFeatureStatesEndpoint()}/`,
        }),
      }),
      getIdentityOverrides: builder.query<
        Res['identityOverrides'],
        Req['getIdentityOverrides']
      >({
        providesTags: [{ id: 'LIST', type: 'IdentityOverride' }],
        query: ({ environmentId, featureId, isEdge, page = 1 }) => ({
          url: isEdge
            ? `environments/${environmentId}/edge-identity-overrides?feature=${featureId}&page=${page}`
            : `environments/${environmentId}/${Utils.getFeatureStatesEndpoint()}/?anyIdentity=1&feature=${featureId}&page=${page}`,
        }),
        transformResponse(
          res: PagedResponse<EdgeIdentityOverrideItem | IdentityOverride>,
        ): Res['identityOverrides'] {
          return {
            ...res,
            results: res.results.map((v) =>
              // Edge nests the feature state beside the identity it is for.
              'feature_state' in v
                ? {
                    ...v.feature_state,
                    identity: { id: v.identity_uuid, identifier: v.identifier },
                  }
                : v,
            ),
          }
        },
      }),
      // END OF ENDPOINTS
    }),
  })

export const {
  useCreateIdentityOverrideMutation,
  useGetIdentityOverridesQuery,
  // END OF EXPORTS
} = identityOverrideService
