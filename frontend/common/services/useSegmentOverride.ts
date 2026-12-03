import { Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'
import { projectFlagService } from './useProjectFlag'
import { getStore } from 'common/store'

export const segmentOverrideService = service
  .enhanceEndpoints({
    addTagTypes: [
      'SegmentOverride',
      'FeatureState',
      'CreateSegmentOverride',
      'FeatureList',
      'ProjectFlag',
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      createSegmentOverride: builder.mutation<
        Res['createSegmentOverride'],
        Req['createSegmentOverride']
      >({
        invalidatesTags: [
          { id: 'LIST', type: 'CreateSegmentOverride' },
          { id: 'LIST', type: 'FeatureState' },
          // The feature list counts each feature's overrides.
          'FeatureList',
          'ProjectFlag',
        ],
        query: (query: Req['createSegmentOverride']) => ({
          body: query,
          method: 'POST',
          url: `environments/${query.environmentId}/features/${query.featureId}/create-segment-override/`,
        }),
        transformResponse: (res) => {
          getStore().dispatch(
            projectFlagService.util.invalidateTags(['ProjectFlag']),
          )
          return res
        },
      }),
      // END OF ENDPOINTS
    }),
  })

export async function createSegmentOverride(
  store: any,
  data: Req['createSegmentOverride'],
  options?: Parameters<
    typeof segmentOverrideService.endpoints.createSegmentOverride.initiate
  >[1],
) {
  return store.dispatch(
    segmentOverrideService.endpoints.createSegmentOverride.initiate(
      data,
      options,
    ),
  )
}
// END OF FUNCTION_EXPORTS

export const {
  useCreateSegmentOverrideMutation,
  // END OF EXPORTS
} = segmentOverrideService

/* Usage examples:
const { data, isLoading } = useGetCreateSegmentOverrideQuery({ id: 2 }, {}) //get hook
const [createSegmentOverride, { isLoading, data, isSuccess }] = useCreateSegmentOverrideMutation() //create hook
segmentOverrideService.endpoints.getCreateSegmentOverride.select({id: 2})(store.getState()) //access data from any function
*/
