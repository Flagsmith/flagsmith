import { ProjectFlag, Res } from 'common/types/responses'
import { Req } from 'common/types/requests'
import { AUTOMATIC_BAGGAGE_HEADERS } from 'common/utils/automaticBaggage'
import { service } from 'common/service'
import Utils from 'common/utils/utils'
import { sortMultivariateOptions } from 'common/utils/multivariate'
import { recursivePageGet } from 'common/utils/recursivePageGet'

/**
 * Number of features to display per page in the features list.
 */
export const FEATURES_PAGE_SIZE = 50
export const projectFlagService = service
  .enhanceEndpoints({
    addTagTypes: [
      'ProjectFlag',
      'FeatureList',
      'FeatureState',
      'Environment',
      'LifecycleCounts',
    ],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      addFlagGroupOwners: builder.mutation<
        Res['projectFlag'],
        Req['addFlagGroupOwners']
      >({
        invalidatesTags: (res) => [{ id: res?.id, type: 'ProjectFlag' }],
        query: ({ feature_id, project_id, ...body }) => ({
          body,
          method: 'POST',
          url: `projects/${project_id}/features/${feature_id}/add-group-owners/`,
        }),
      }),
      addFlagOwners: builder.mutation<Res['projectFlag'], Req['addFlagOwners']>(
        {
          invalidatesTags: (res) => [{ id: res?.id, type: 'ProjectFlag' }],
          query: ({ feature_id, project_id, ...body }) => ({
            body,
            method: 'POST',
            url: `projects/${project_id}/features/${feature_id}/add-owners/`,
          }),
        },
      ),

      createProjectFlag: builder.mutation<
        Res['projectFlag'],
        Req['createProjectFlag']
      >({
        invalidatesTags: [
          { id: 'LIST', type: 'ProjectFlag' },
          { id: 'LIST', type: 'FeatureList' },
          'LifecycleCounts',
        ],
        query: (query: Req['createProjectFlag']) => ({
          body: query.body,
          headers: query.isAutomatic ? AUTOMATIC_BAGGAGE_HEADERS : undefined,
          method: 'POST',
          url: `projects/${query.project_id}/features/`,
        }),
      }),

      getFeatureList: builder.query<Res['featureList'], Req['getFeatureList']>({
        providesTags: (_res, _meta, req) => [
          {
            id: `${req?.projectId}-${req?.environmentId}`,
            type: 'FeatureList',
          },
          { id: 'LIST', type: 'FeatureList' },
        ],
        query: (query: Req['getFeatureList']) => {
          const { environmentId, projectId, ...params } = query
          return {
            params: {
              ...params,
              environment: parseInt(environmentId),
              page: params.page || 1,
              page_size: params.page_size || FEATURES_PAGE_SIZE,
            },
            url: `projects/${projectId}/features/`,
          }
        },
        transformResponse: (
          response: {
            results: Res['featureList']['results']
            count: number
            next: string | null
            previous: string | null
          },
          _,
          arg,
        ) => ({
          ...response,
          environmentStates: response.results.reduce((acc, feature) => {
            if (feature.environment_feature_state) {
              acc[feature.id] = {
                ...feature.environment_feature_state,
                feature: feature.id,
              }
            }
            return acc
          }, {} as Res['featureList']['environmentStates']),
          pagination: {
            count: response.count,
            currentPage: arg.page || 1,
            next: response.next,
            pageSize: arg.page_size || FEATURES_PAGE_SIZE,
            previous: response.previous,
          },
          results: response.results.map((feature) => ({
            ...feature,
            multivariate_options: sortMultivariateOptions(
              feature.multivariate_options,
            ),
          })),
        }),
      }),

      getLifecycleStatusCounts: builder.query<
        Res['lifecycleStatusCounts'],
        Req['getLifecycleStatusCounts']
      >({
        providesTags: ['LifecycleCounts'],
        query: ({ environment }) => ({
          url: `environments/${environment}/feature-lifecycle-counts/`,
        }),
      }),

      getProjectFlag: builder.query<Res['projectFlag'], Req['getProjectFlag']>({
        providesTags: (res) => [{ id: res?.id, type: 'ProjectFlag' }],
        query: (query: Req['getProjectFlag']) => ({
          url: `projects/${query.project}/features/${query.id}/`,
        }),
        transformResponse: (res: Res['projectFlag']) => ({
          ...res,
          multivariate_options: sortMultivariateOptions(
            res.multivariate_options,
          ),
        }),
      }),

      getProjectFlags: builder.query<
        Res['projectFlags'],
        Req['getProjectFlags']
      >({
        providesTags: (res, _, req) => [
          {
            id: [req?.project, req?.environment, req?.segment]
              .filter(Boolean)
              .join('-'),
            type: 'ProjectFlag',
          },
          // Refreshed with the feature list, as it carries the same states.
          {
            id: `${req?.project}-${req?.environment}`,
            type: 'FeatureList',
          },
          { id: 'LIST', type: 'FeatureList' },
        ],
        queryFn: async (args, _, _2, baseQuery) => {
          return await recursivePageGet<ProjectFlag>(
            `projects/${args.project}/features/?${Utils.toParam({
              ...args,
              page_size: 999,
            })}`,
            null,
            baseQuery,
          )
        },
      }),

      removeFlagGroupOwners: builder.mutation<
        Res['projectFlag'],
        Req['removeFlagGroupOwners']
      >({
        invalidatesTags: (res) => [{ id: res?.id, type: 'ProjectFlag' }],
        query: ({ feature_id, project_id, ...body }) => ({
          body,
          method: 'POST',
          url: `projects/${project_id}/features/${feature_id}/remove-group-owners/`,
        }),
      }),

      removeFlagOwners: builder.mutation<
        Res['projectFlag'],
        Req['removeFlagOwners']
      >({
        invalidatesTags: (res) => [{ id: res?.id, type: 'ProjectFlag' }],
        query: ({ feature_id, project_id, ...body }) => ({
          body,
          method: 'POST',
          url: `projects/${project_id}/features/${feature_id}/remove-owners/`,
        }),
      }),

      removeProjectFlag: builder.mutation<void, Req['removeProjectFlag']>({
        // The feature's own entry too, so a page holding it sees the delete
        invalidatesTags: (_res, _error, { flag_id }) => [
          { id: flag_id, type: 'ProjectFlag' },
          { id: 'LIST', type: 'ProjectFlag' },
          { id: 'LIST', type: 'FeatureList' },
          { id: 'METRICS', type: 'Environment' },
          'LifecycleCounts',
        ],
        query: ({ flag_id, project_id }) => ({
          method: 'DELETE',
          url: `projects/${project_id}/features/${flag_id}/`,
        }),
      }),

      updateProjectFlag: builder.mutation<
        Res['projectFlag'],
        Req['updateProjectFlag']
      >({
        invalidatesTags: (res) => [
          { id: 'LIST', type: 'ProjectFlag' },
          { id: res?.id, type: 'ProjectFlag' },
          { id: 'LIST', type: 'FeatureList' },
          'LifecycleCounts',
        ],
        query: (query: Req['updateProjectFlag']) => ({
          body: query.body,
          method: 'PUT',
          url: `projects/${query.project_id}/features/${query.feature_id}/`,
        }),
      }),
    }),
  })

export async function getProjectFlags(
  store: any,
  data: Req['getProjectFlags'],
  options?: Parameters<
    typeof projectFlagService.endpoints.getProjectFlags.initiate
  >[1],
) {
  return store.dispatch(
    projectFlagService.endpoints.getProjectFlags.initiate(data, options),
  )
}
export async function getProjectFlag(
  store: any,
  data: Req['getProjectFlag'],
  options?: Parameters<
    typeof projectFlagService.endpoints.getProjectFlag.initiate
  >[1],
) {
  return store.dispatch(
    projectFlagService.endpoints.getProjectFlag.initiate(data, options),
  )
}
export async function updateProjectFlag(
  store: any,
  data: Req['updateProjectFlag'],
  options?: Parameters<
    typeof projectFlagService.endpoints.updateProjectFlag.initiate
  >[1],
) {
  return store.dispatch(
    projectFlagService.endpoints.updateProjectFlag.initiate(data, options),
  )
}
export async function createProjectFlag(
  store: any,
  data: Req['createProjectFlag'],
  options?: Parameters<
    typeof projectFlagService.endpoints.createProjectFlag.initiate
  >[1],
) {
  return store.dispatch(
    projectFlagService.endpoints.createProjectFlag.initiate(data, options),
  )
}
export async function removeProjectFlag(
  store: any,
  data: Req['removeProjectFlag'],
  options?: Parameters<
    typeof projectFlagService.endpoints.removeProjectFlag.initiate
  >[1],
) {
  return store.dispatch(
    projectFlagService.endpoints.removeProjectFlag.initiate(data, options),
  )
}

export const {
  useAddFlagGroupOwnersMutation,
  useAddFlagOwnersMutation,
  useCreateProjectFlagMutation,
  useGetFeatureListQuery,
  useGetLifecycleStatusCountsQuery,
  useGetProjectFlagQuery,
  useGetProjectFlagsQuery,
  useRemoveFlagGroupOwnersMutation,
  useRemoveFlagOwnersMutation,
  useRemoveProjectFlagMutation,
  useUpdateProjectFlagMutation,
} = projectFlagService
