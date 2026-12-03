import {
  ChangeRequest,
  ChangeSet,
  FeatureState,
  Res,
} from 'common/types/responses'
import { Req } from 'common/types/requests'
import { service } from 'common/service'
import Utils from 'common/utils/utils'
import sortBy from 'lodash/sortBy'
import moment from 'moment'
import transformCorePaging from 'common/transformCorePaging'
import {
  addFeatureSegmentsToFeatureStates,
  featureStateService,
} from './useFeatureState'

export const changeRequestService = service
  .enhanceEndpoints({
    addTagTypes: ['ChangeRequest', 'FeatureList', 'ProjectFlag'],
  })
  .injectEndpoints({
    endpoints: (builder) => ({
      actionChangeRequest: builder.mutation<
        Res['actionChangeRequest'],
        Req['actionChangeRequest']
      >({
        invalidatesTags: (_, error, { actionType, id }) => {
          if (error) return []
          const tags = [
            { id, type: 'ChangeRequest' as const },
            { id: 'LIST', type: 'ChangeRequest' as const },
          ]
          // Committing changes the features it holds.
          return actionType === 'commit'
            ? [...tags, 'FeatureList' as const, 'ProjectFlag' as const]
            : tags
        },
        onQueryStarted: async (_, { dispatch, queryFulfilled }) => {
          try {
            await queryFulfilled
            dispatch(featureStateService.util.invalidateTags(['FeatureState']))
          } catch {
            // The mutation's own error state reports the failure
          }
        },
        query: ({ actionType, id }) => ({
          body: {},
          method: 'POST',
          url: `features/workflows/change-requests/${id}/${actionType}/`,
        }),
      }),
      createEnvironmentChangeRequest: builder.mutation<
        Res['createEnvironmentChangeRequest'],
        Req['createEnvironmentChangeRequest']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'ChangeRequest' }],
        query: ({
          approvals,
          environmentId,
          featureId,
          live_from,
          ...rest
        }) => ({
          body: {
            ...rest,
            // The modal hands back users and groups in one list.
            approvals: approvals.filter((approval) => !!approval.user),
            // The API reads the schedule from the change set, not the change
            // request, and stages dependency changes into it.
            change_sets: [
              {
                feature: featureId,
                feature_states_to_create: [],
                feature_states_to_update: [],
                live_from: live_from || new Date().toISOString(),
                segment_ids_to_delete_overrides: [],
              },
            ],
            // Required, even when empty.
            feature_states: [],
            group_assignments: approvals.filter((approval) => !!approval.group),
          },
          method: 'POST',
          url: `environments/${environmentId}/create-change-request/`,
        }),
      }),

      deleteChangeRequest: builder.mutation<void, Req['deleteChangeRequest']>({
        invalidatesTags: [{ id: 'LIST', type: 'ChangeRequest' }],
        query: ({ id }) => ({
          method: 'DELETE',
          url: `features/workflows/change-requests/${id}/`,
        }),
      }),

      getChangeRequest: builder.query<
        Res['changeRequest'],
        Req['getChangeRequest']
      >({
        providesTags: (_, _2, { id }) => [{ id, type: 'ChangeRequest' }],
        queryFn: async ({ id }, api, _extraOptions, baseQuery) => {
          const res = await baseQuery({
            url: `features/workflows/change-requests/${id}/`,
          })
          if (res.error) return { error: res.error }
          const changeRequest = res.data as ChangeRequest
          return {
            data: {
              ...changeRequest,
              feature_states: await Promise.all(
                changeRequest.feature_states.map(
                  addFeatureSegmentsToFeatureStates(api),
                ),
              ),
            },
          }
        },
      }),

      getChangeRequests: builder.query<
        Res['changeRequests'],
        Req['getChangeRequests']
      >({
        providesTags: [{ id: 'LIST', type: 'ChangeRequest' }],
        query: ({ environmentId, ...rest }) => ({
          url: `environments/${environmentId}/list-change-requests/?${Utils.toParam(
            { ...rest },
          )}`,
        }),
        transformResponse: (res, _, req) => transformCorePaging(req, res),
      }),

      getScheduledChangeRequests: builder.query<
        Res['changeRequests'],
        Req['getScheduledChangeRequests']
      >({
        providesTags: [{ id: 'LIST', type: 'ChangeRequest' }],
        // Read the time per request, so a refetch after a commit uses the current time
        query: ({ environmentId, ...rest }) => ({
          url: `environments/${environmentId}/list-change-requests/?${Utils.toParam(
            {
              ...rest,
              committed: true,
              live_from_after: new Date().toISOString(),
            },
          )}`,
        }),
        transformResponse: (res, _, req) => transformCorePaging(req, res),
      }),
      // The feature modal's request, with its states built by the caller.
      saveChangeRequest: builder.mutation<
        ChangeRequest,
        Req['saveChangeRequest']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'ChangeRequest' }],
        query: ({ body, environmentId, id }) => ({
          body,
          method: id ? 'PUT' : 'POST',
          url: id
            ? `features/workflows/change-requests/${id}/`
            : `environments/${environmentId}/create-change-request/`,
        }),
      }),
      updateChangeRequest: builder.mutation<
        Res['updateChangeRequest'],
        Req['updateChangeRequest']
      >({
        invalidatesTags: [{ id: 'LIST', type: 'ChangeRequest' }],
        query: (changeRequest) => ({
          body: changeRequest,
          method: 'PUT',
          url: `features/workflows/change-requests/${changeRequest.id}/`,
        }),
      }),
      updateChangeRequestAssignees: builder.mutation<
        Res['updateChangeRequest'],
        Req['updateChangeRequestAssignees']
      >({
        invalidatesTags: (_, error, { id }) =>
          error
            ? []
            : [
                { id, type: 'ChangeRequest' },
                { id: 'LIST', type: 'ChangeRequest' },
              ],
        // Re-read first so the PUT carries the stored change, not the page's copy
        queryFn: async (
          { approvals, group_assignments, id },
          _api,
          _extraOptions,
          baseQuery,
        ) => {
          const url = `features/workflows/change-requests/${id}/`
          const res = await baseQuery({ url })
          if (res.error) return { error: res.error }
          const current = res.data as ChangeRequest
          const put = await baseQuery({
            body: {
              ...current,
              approvals,
              environment_feature_versions:
                current.environment_feature_versions?.map((v) => v.uuid),
              group_assignments,
            },
            method: 'PUT',
            url,
          })
          if (put.error) return { error: put.error }
          return { data: put.data as Res['updateChangeRequest'] }
        },
      }),
      // END OF ENDPOINTS
    }),
  })

export async function getChangeRequests(
  store: any,
  data: Req['getChangeRequests'],
  options?: Parameters<
    typeof changeRequestService.endpoints.getChangeRequests.initiate
  >[1],
) {
  return store.dispatch(
    changeRequestService.endpoints.getChangeRequests.initiate(data, options),
  )
}
export async function updateChangeRequest(
  store: any,
  data: Req['updateChangeRequest'],
  options?: Parameters<
    typeof changeRequestService.endpoints.updateChangeRequest.initiate
  >[1],
) {
  return store.dispatch(
    changeRequestService.endpoints.updateChangeRequest.initiate(data, options),
  )
}
export async function actionChangeRequest(
  store: any,
  data: Req['actionChangeRequest'],
  options?: Parameters<
    typeof changeRequestService.endpoints.actionChangeRequest.initiate
  >[1],
) {
  return store.dispatch(
    changeRequestService.endpoints.actionChangeRequest.initiate(data, options),
  )
}
// END OF FUNCTION_EXPORTS

export const {
  useActionChangeRequestMutation,
  useCreateEnvironmentChangeRequestMutation,
  useDeleteChangeRequestMutation,
  useGetChangeRequestQuery,
  useGetChangeRequestsQuery,
  useGetScheduledChangeRequestsQuery,
  useUpdateChangeRequestAssigneesMutation,
  useUpdateChangeRequestMutation,
  // END OF EXPORTS
} = changeRequestService

/* Usage examples:
const { data, isLoading } = useGetChangeRequestsQuery({ id: 2 }, {}) //get hook
const [createChangeRequests, { isLoading, data, isSuccess }] = useCreateChangeRequestsMutation() //create hook
changeRequestService.endpoints.getChangeRequests.select({id: 2})(store.getState()) //access data from any function
*/
export function parseChangeSet(changeSet: ChangeSet) {
  const parsedChangeSet: {
    feature_states_to_update: FeatureState[]
    feature_states_to_create: FeatureState[]
    segment_ids_to_delete_overrides: number[]
  } = {
    feature_states_to_create: changeSet.feature_states_to_create,
    feature_states_to_update: changeSet.feature_states_to_update,
    segment_ids_to_delete_overrides: changeSet.segment_ids_to_delete_overrides,
  }

  return {
    ...parsedChangeSet,
    feature_states_to_create: Array.isArray(
      parsedChangeSet.feature_states_to_create,
    )
      ? parsedChangeSet.feature_states_to_create
      : [],
    feature_states_to_update: Array.isArray(
      parsedChangeSet.feature_states_to_update,
    )
      ? parsedChangeSet.feature_states_to_update
      : [],
    segment_ids_to_delete_overrides: Array.isArray(
      parsedChangeSet.segment_ids_to_delete_overrides,
    )
      ? parsedChangeSet.segment_ids_to_delete_overrides
      : [],
  }
}

export function mergeChangeSets(
  changeSets: ChangeSet[] | undefined,
  featureStates: FeatureState[] | undefined,
  conflicts: ChangeRequest['conflicts'] | undefined,
) {
  let mergedFeatureStates = (featureStates || []).concat([])

  const safeChangeSets = changeSets || []
  safeChangeSets.forEach((changeSet) => {
    const parsedChangeSet = parseChangeSet(changeSet)
    const toUpsert = (parsedChangeSet.feature_states_to_create || []).concat(
      parsedChangeSet.feature_states_to_update,
    )

    toUpsert.forEach((v) => {
      // Remove the existing feature state if it exists
      mergedFeatureStates = mergedFeatureStates.filter((mergedFeatureState) => {
        return (
          mergedFeatureState.feature_segment?.segment !==
          v.feature_segment?.segment
        )
      })

      // Add the new or updated feature state
      mergedFeatureStates = mergedFeatureStates.concat([v])
    })

    // Remove any to delete segment overrides
    mergedFeatureStates = mergedFeatureStates.filter(
      (v) =>
        !v.feature_segment?.segment ||
        !parsedChangeSet.segment_ids_to_delete_overrides?.includes(
          v.feature_segment?.segment,
        ),
    )
  })

  return mergedFeatureStates.map((featureState) => {
    const conflict = sortBy(
      conflicts,
      //prioritise newly published conflicts as we show those when diffing change requests
      (conflict) => -moment(conflict.published_at).valueOf(),
    )?.find(
      (conflict) =>
        (conflict.segment_id || null) ===
        (featureState.feature_segment?.segment || null),
    )
    return {
      ...featureState,
      conflict: conflict,
    }
  })
}
