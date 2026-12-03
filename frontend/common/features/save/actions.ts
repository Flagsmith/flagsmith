import type { SaveContext } from './shared'
import Utils from 'common/utils/utils'
import { FeatureState, ProjectFlag } from 'common/types/responses'
import {
  createFeature,
  saveFeatureSettings,
  saveVariations,
} from './projectFeature'
import { saveEnvironmentState } from './environmentState'
import { ChangeRequestDraft, saveChangeRequest } from './changeRequest'
import {
  FeatureDraft,
  finishSaving,
  NewFeatureDraft,
  SegmentOverrideDraft,
  startSaving,
} from './shared'

const withDefaultKeys = (options: FeatureDraft['multivariate_options']) =>
  options?.map((v, i) => ({
    ...v,
    key: v.key || Utils.getDefaultVariantKey(i),
  }))

// Keeps each variation's project weight, as only the environment's changes.
const withProjectWeights = (flag: FeatureDraft, projectFlag: FeatureDraft) =>
  flag.multivariate_options?.map((v, i) => {
    const project =
      projectFlag.multivariate_options?.find((p) => p.id === v.id) || v
    return {
      ...v,
      default_percentage_allocation: project.default_percentage_allocation,
      key: v.key || Utils.getDefaultVariantKey(i),
    }
  })

export const createFlag = (
  ctx: SaveContext,
  projectId: number,
  environmentId: string,
  flag: NewFeatureDraft,
) =>
  createFeature(ctx, projectId, environmentId, {
    ...flag,
    multivariate_options: withDefaultKeys(flag.multivariate_options),
  })

export const editFeatureValue = async (
  ctx: SaveContext,
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  environmentFlag: any,
) => {
  const saved = await saveVariations(ctx, projectId, {
    ...projectFlag,
    multivariate_options: withProjectWeights(flag, projectFlag),
  })
  if (!saved) return false
  return saveEnvironmentState(
    ctx,
    projectId,
    environmentId,
    flag,
    saved,
    {
      ...environmentFlag,
      multivariate_feature_state_values: (saved.multivariate_options || []).map(
        (v, i) => ({ ...flag.multivariate_options?.[i], id: v.id }),
      ),
    },
    null,
    'VALUE',
  )
}

export const toggleFlag = (
  ctx: SaveContext,
  projectId: number,
  environmentId: string,
  projectFlag: ProjectFlag,
  environmentFlag: FeatureState,
) =>
  editFeatureValue(
    ctx,
    projectId,
    environmentId,
    // Saving takes a project flag carrying the environment's state.
    {
      ...projectFlag,
      default_enabled: !environmentFlag.enabled,
      initial_value: environmentFlag.feature_state_value,
      multivariate_options: projectFlag.multivariate_options.map((mv) => ({
        ...mv,
        default_percentage_allocation:
          environmentFlag.multivariate_feature_state_values.find(
            (v) => v.multivariate_feature_option === mv.id,
          )?.percentage_allocation ?? mv.default_percentage_allocation,
      })),
    },
    projectFlag,
    environmentFlag,
  )

export const editFeatureSegments = (
  ctx: SaveContext,
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  environmentFlag: any,
  segmentOverrides: SegmentOverrideDraft[],
) =>
  saveEnvironmentState(
    ctx,
    projectId,
    environmentId,
    flag,
    projectFlag,
    {
      ...environmentFlag,
      multivariate_feature_state_values: flag.multivariate_options,
    },
    segmentOverrides,
    'SEGMENT',
  )

export const editFeatureSettings = (
  ctx: SaveContext,
  projectId: number,
  _environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
) =>
  saveFeatureSettings(ctx, projectId, {
    ...projectFlag,
    ...flag,
    multivariate_options: flag.multivariate_options?.map((v) => ({
      ...v,
      default_percentage_allocation: (
        projectFlag.multivariate_options?.find((p) => p.id === v.id) || v
      ).default_percentage_allocation,
    })),
  })

export const createChangeRequest = (
  ctx: SaveContext,
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  environmentFlag: any,
  segmentOverrides: SegmentOverrideDraft[] | null,
  changeRequest: ChangeRequestDraft,
  commit: boolean,
) => {
  // Only the weight belongs to this environment, so take the rest as stored.
  const weightedVariations = (projectFlag.multivariate_options || []).map(
    (option) => ({
      ...option,
      default_percentage_allocation:
        flag.multivariate_options?.find((v) => v.id === option.id)
          ?.default_percentage_allocation ??
        option.default_percentage_allocation,
    }),
  )
  return saveChangeRequest(
    ctx,
    projectId,
    environmentId,
    flag,
    projectFlag,
    {
      ...environmentFlag,
      multivariate_feature_state_values: Utils.mapMvOptionsToStateValues(
        weightedVariations,
        environmentFlag.multivariate_feature_state_values,
      ),
    },
    segmentOverrides,
    changeRequest,
    commit,
  )
}

// Unlike the other saves this doesn't go on to an environment state save, so
// it owns the saving state.
export const saveVariationValues = async (
  ctx: SaveContext,
  projectId: number,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
) => {
  startSaving(ctx)
  const saved = await saveVariations(ctx, projectId, {
    ...projectFlag,
    multivariate_options: withDefaultKeys(flag.multivariate_options),
  })
  if (!saved) return null
  finishSaving(ctx)
  return saved
}
