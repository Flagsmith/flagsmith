import { FeatureState, PagedResponse, Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'
import Utils from 'common/utils/utils'
import { getFeatureSegment } from './useFeatureSegment'
import { recursivePageGet } from 'common/utils/recursivePageGet'
import type { AppDispatch } from 'common/store'
// Swaps a state's feature segment id for the feature segment.
export const addFeatureSegmentsToFeatureStates =
  (store: { dispatch: AppDispatch }) => async (v: any) => {
    if (typeof v.feature_segment !== 'number') {
      return v
    }
    const featureSegmentData = await getFeatureSegment(store, {
      id: v.feature_segment,
    })
    return {
      ...v,
      feature_segment: featureSegmentData.data,
    }
  }
const featureStateSaveTags = [
  { id: 'LIST', type: 'FeatureList' as const },
  { id: 'LIST', type: 'FeatureState' as const },
  { id: 'METRICS', type: 'Environment' as const },
  'ProjectFlag' as const,
  'LifecycleCounts' as const,
]

export const featureStateService = service
  .enhanceEndpoints({
    addTagTypes: [
      'FeatureState',
      'FeatureList',
      'Environment',
      'LifecycleCounts',
      'ProjectFlag',
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      getAllEnvironmentFeatureStates: builder.query<
        Res['featureStates'],
        Req['getAllEnvironmentFeatureStates']
      >({
        providesTags: [{ id: 'LIST', type: 'FeatureState' }],
        queryFn: async (query, _baseQueryApi, _extraOptions, baseQuery) =>
          recursivePageGet<FeatureState>(
            `environments/${query.environmentKey}/featurestates/?page_size=999`,
            null,
            baseQuery,
          ),
      }),
      getEnvironmentFeatureState: builder.query<
        Res['environmentFeatureState'],
        Req['getEnvironmentFeatureState']
      >({
        providesTags: [{ id: 'LIST', type: 'FeatureState' }],
        query: ({ environmentId, feature }) => ({
          url: `environments/${environmentId}/featurestates/?feature=${feature}`,
        }),
        transformResponse: (res: PagedResponse<FeatureState>) =>
          res.results[0] ?? null,
      }),
      getEnvironmentFeatureStateById: builder.query<
        FeatureState,
        Req['getEnvironmentFeatureStateById']
      >({
        providesTags: [{ id: 'LIST', type: 'FeatureState' }],
        query: ({ environmentId, id }) => ({
          url: `environments/${environmentId}/featurestates/${id}/`,
        }),
      }),
      getFeatureStates: builder.query<
        Res['featureStates'],
        Req['getFeatureStates']
      >({
        providesTags: [{ id: 'LIST', type: 'FeatureState' }],
        queryFn: async (query, baseQueryApi, extraOptions, baseQuery) => {
          const {
            data,
          }: {
            data: PagedResponse<
              Omit<FeatureState, 'feature_segment'> & {
                feature_segment: number | null
              }
            >
          } = await baseQuery({
            url: `features/featurestates/?${Utils.toParam(query)}`,
          })
          const results = await Promise.all(
            data.results.map(addFeatureSegmentsToFeatureStates(baseQueryApi)),
          )
          return {
            data: {
              ...data,
              results,
            },
          }
        },
      }),
      saveEnvironmentFeatureState: builder.mutation<
        FeatureState,
        Req['saveEnvironmentFeatureState']
      >({
        invalidatesTags: featureStateSaveTags,
        query: ({ body, environmentId, id }) => ({
          body,
          method: id ? 'PUT' : 'POST',
          url: `environments/${environmentId}/featurestates/${
            id ? `${id}/` : ''
          }`,
        }),
      }),
      updateFeatureState: builder.mutation<
        Res['featureState'],
        Req['updateFeatureState']
      >({
        invalidatesTags: (_res, _meta, _req) => [
          { id: 'LIST', type: 'FeatureList' },
          { id: 'LIST', type: 'FeatureState' },
          { id: 'METRICS', type: 'Environment' },
          { type: 'ProjectFlag' },
        ],
        query: (query: Req['updateFeatureState']) => ({
          body: query.body,
          method: 'PUT',
          url: `environments/${query.environmentId}/featurestates/${query.environmentFlagId}/`,
        }),
      }),
      updateSegmentFeatureState: builder.mutation<
        FeatureState,
        Req['updateSegmentFeatureState']
      >({
        invalidatesTags: featureStateSaveTags,
        query: ({ body, id }) => ({
          body,
          method: 'PUT',
          url: `features/featurestates/${id}/`,
        }),
      }),
    }),
  })

export async function getFeatureStates(
  store: any,
  data: Req['getFeatureStates'],
  options?: Parameters<
    typeof featureStateService.endpoints.getFeatureStates.initiate
  >[1],
) {
  return store.dispatch(
    featureStateService.endpoints.getFeatureStates.initiate(data, options),
  )
}

export async function updateFeatureState(
  store: any,
  data: Req['updateFeatureState'],
  options?: Parameters<
    typeof featureStateService.endpoints.updateFeatureState.initiate
  >[1],
) {
  return store.dispatch(
    featureStateService.endpoints.updateFeatureState.initiate(data, options),
  )
}

export const {
  useGetAllEnvironmentFeatureStatesQuery,
  useGetEnvironmentFeatureStateQuery,
  useGetFeatureStatesQuery,
  useUpdateFeatureStateMutation,
} = featureStateService
