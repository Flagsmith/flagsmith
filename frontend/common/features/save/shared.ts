import { AppDispatch, StoreStateType } from 'common/store'
import {
  FeatureListState,
  featureSaveFailed,
  featureSaveStarted,
  featureSaved,
  FeatureSavedPayload,
} from 'common/featureListSlice'
import { projectFlagService } from 'common/services/useProjectFlag'
import { toFetchError } from 'common/utils/fetchError'
import { sortMultivariateOptions } from 'common/utils/multivariate'
import { Req } from 'common/types/requests'
import {
  FeatureState,
  ProjectFlag,
  User,
  UserGroupSummary,
} from 'common/types/responses'

// The store the save functions work against: a thunk's or useStore()'s.
export type SaveContext = {
  dispatch: AppDispatch
  getState: () => StoreStateType
}

// What the feature modal saves: a project flag carrying this environment's
// enabled state and value, as the API took it before versioning.
export type FeatureDraft = Omit<
  Partial<ProjectFlag>,
  'owners' | 'group_owners'
> & {
  // Ids from the modal, or the objects when it is a stored project flag.
  owners?: number[] | User[]
  group_owners?: number[] | UserGroupSummary[]
  live_from?: string
  skipSaveProjectFeature?: boolean
}

// A feature the modal is creating, which only ever carries owner ids.
export type NewFeatureDraft = FeatureDraft & {
  owners?: number[]
  group_owners?: number[]
}

// A segment override as the modal edits it, before it is saved.
export type SegmentOverrideDraft = {
  created?: boolean
  enabled: boolean
  feature: number
  feature_segment_value?: any
  id?: number
  is_system_segment?: boolean
  multivariate_options?: any[]
  originalPriority?: number
  priority?: number
  segment: number
  segment_name?: string
  toRemove?: boolean
  uuid?: string
  value: any
}

export const startSaving = (ctx: SaveContext) => {
  ctx.dispatch(featureSaveStarted())
}

export const finishSaving = (
  ctx: SaveContext,
  payload: FeatureSavedPayload = {},
) => {
  ctx.dispatch(featureSaved(payload))
}

export const failSaving = async (ctx: SaveContext, e: unknown) => {
  ctx.dispatch(featureSaveFailed(await toFetchError(e)))
}

export const getFeatureList = (ctx: SaveContext): FeatureListState =>
  ctx.getState().featureList

export const invalidateFeatureLists = (ctx: SaveContext) => {
  ctx.dispatch(
    projectFlagService.util.invalidateTags(['ProjectFlag', 'FeatureList']),
  )
}

export const parseFlag = (flag: any) => ({
  ...flag,
  feature_segments: flag.feature_segments?.map((fs: any) => ({
    ...fs,
    segment: fs.segment.id,
  })),
  multivariate_options:
    flag.multivariate_options &&
    sortMultivariateOptions(flag.multivariate_options),
})

export const convertSegmentOverrideToFeatureState = (
  override: SegmentOverrideDraft,
  i: number,
  changeRequest?: Req['createChangeRequest'],
): any => ({
  enabled: override.enabled,
  feature: override.feature,
  feature_segment: {
    id: override.id,
    priority: override.priority ?? i,
    segment: override.segment,
    uuid: override.uuid,
  },
  feature_state_value: override.value,
  id: override.id,
  live_from: changeRequest?.live_from,
  multivariate_feature_state_values: changeRequest
    ? override.multivariate_options?.map((v) => ({
        id: v.id,
        multivariate_feature_option: v.multivariate_feature_option ?? v.id,
        percentage_allocation:
          v.percentage_allocation ?? v.default_percentage_allocation,
      }))
    : override.multivariate_options?.map((v) => ({
        multivariate_feature_option: v.multivariate_feature_option ?? v.id,
        percentage_allocation:
          v.percentage_allocation ?? v.default_percentage_allocation,
      })),
  toRemove: override.toRemove,
})

// Matches the stored variation states to the weights being saved.
export const withStoredVariationIds = (
  storedStates: FeatureState['multivariate_feature_state_values'] | undefined,
  environmentFlag: { multivariate_feature_state_values?: any[] },
) =>
  storedStates?.map((v) => {
    const matching =
      environmentFlag.multivariate_feature_state_values?.find(
        (m) => m.id === v.multivariate_feature_option,
      ) || {}
    return {
      ...v,
      percentage_allocation: matching.default_percentage_allocation,
    }
  })
