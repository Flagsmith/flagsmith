import cloneDeep from 'lodash/cloneDeep'
import API from 'project/api'
import Constants from 'common/constants'
import Project from 'common/project'
import Utils from 'common/utils/utils'
import data from 'common/data/base/_data'
import { getStore } from 'common/store'
import { environmentFlagSaved } from 'common/featureListSlice'
import { getCurrentEnvironment } from 'common/hooks/useCurrentProject'
import { createSegmentOverride } from 'common/services/useSegmentOverride'
import { updateSegmentPriorities } from 'common/services/useSegmentPriority'
import {
  failSaving,
  FeatureDraft,
  finishSaving,
  invalidateFeatureLists,
  SegmentOverrideDraft,
  startSaving,
  withStoredVariationIds,
} from './shared'
import { saveVersionedState } from './versionedState'

export type SaveMode = 'VALUE' | 'SEGMENT'

const featureStateUrl = (environmentId: string, id?: number) =>
  `${Project.api}environments/${environmentId}/featurestates/${
    id === undefined ? '' : `${id}/`
  }`

// Creates new overrides and deletes removed ones, one at a time, and returns
// the list with the created ones filled in from the API.
const syncSegmentOverrides = async (
  environmentId: string,
  overrides: SegmentOverrideDraft[],
) => {
  const result = [...overrides]
  for (let i = 0; i < overrides.length; i++) {
    const v = overrides[i]
    if (v.toRemove) {
      if (v.id) {
        await data.delete(`${Project.api}features/feature-segments/${v.id}/`)
      }
      continue
    }
    if (v.id) continue
    const created = await createSegmentOverride(
      getStore(),
      {
        enabled: !!v.enabled,
        environmentId,
        featureId: v.feature,
        feature_segment: { segment: v.segment },
        feature_state_value: Utils.valueToFeatureState(v.value),
        multivariate_feature_state_values: v.multivariate_options ?? null,
      },
      { forceRefetch: true },
    )
    if (!created.data) throw created.error
    const saved = created.data
    result[i] = {
      created: true,
      enabled: saved.enabled,
      feature: v.feature,
      feature_segment_value: {
        change_request: saved.change_request,
        created_at: saved.created_at,
        deleted_at: saved.deleted_at,
        enabled: saved.enabled,
        environment: saved.environment,
        feature: v.feature,
        feature_state_value: saved.feature_state_value,
        id: saved.id,
        identity: saved.identity,
        live_from: saved.live_from,
        updated_at: saved.updated_at,
        uuid: saved.uuid,
      },
      id: saved.feature_segment.id,
      multivariate_options: v.multivariate_options,
      // Where the override was moved to, rather than where it was
      // created, so the priorities saved next keep it there.
      priority: v.priority ?? saved.feature_segment.priority,
      segment: saved.feature_segment.segment,
      segment_name: v.segment_name,
      uuid: saved.feature_segment.uuid,
      value: v.value,
    }
  }
  return result.filter((override) => !override.toRemove)
}

const saveValue = async (
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  environmentFlag: any,
) => {
  if (!environmentFlag) {
    return data.post(featureStateUrl(environmentId), {
      ...flag,
      enabled: false,
      environment: environmentId,
      feature: projectFlag,
    })
  }
  const stored = await data.get(
    featureStateUrl(environmentId, environmentFlag.id),
  )
  const typedValue = Utils.getTypedValue(
    flag.initial_value ?? null,
    undefined,
    true,
  )
  return data.put(featureStateUrl(environmentId, environmentFlag.id), {
    ...environmentFlag,
    enabled: flag.default_enabled,
    feature_state_value: typedValue === '' ? null : typedValue,
    multivariate_feature_state_values: withStoredVariationIds(
      stored.multivariate_feature_state_values,
      environmentFlag,
    ),
  })
}

const saveSegmentValues = async (
  overrides: SegmentOverrideDraft[],
  environmentFlag: any,
) => {
  const priorityChanged = overrides.find(
    (v) => v.originalPriority !== v.priority,
  )
  if (priorityChanged) {
    await updateSegmentPriorities(
      getStore(),
      overrides.flatMap((override, index) =>
        override.id === undefined
          ? []
          : [{ id: override.id, priority: override.priority ?? index }],
      ),
    )
  }
  return Promise.all(
    overrides.map((override) =>
      // System segment overrides can't be changed directly.
      !override.created && !override.is_system_segment
        ? data.put(
            `${Project.api}features/featurestates/${override.feature_segment_value.id}/`,
            {
              ...override.feature_segment_value,
              enabled: override.enabled,
              feature_state_value: Utils.valueToFeatureState(override.value),
              multivariate_feature_state_values:
                override.multivariate_options?.map((o) =>
                  o.multivariate_feature_option
                    ? o
                    : {
                        multivariate_feature_option:
                          environmentFlag.multivariate_feature_state_values[
                            o.multivariate_feature_option_index
                          ].multivariate_feature_option,
                        percentage_allocation: o.percentage_allocation,
                      },
                ),
            },
          )
        : Promise.resolve(override),
    ),
  )
}

// Saves the environment's value (mode VALUE) or segment overrides
// (mode SEGMENT) for a feature. Resolves whether it saved.
export const saveEnvironmentState = async (
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  _environmentFlag: any,
  _segmentOverrides: SegmentOverrideDraft[] | null,
  mode: SaveMode,
): Promise<boolean> => {
  // The inputs can come from frozen store state, and the saves below fill
  // them in.
  const environmentFlag = cloneDeep(_environmentFlag)
  const segmentOverrides = cloneDeep(_segmentOverrides)
  startSaving()
  API.trackEvent(Constants.events.EDIT_FEATURE)
  try {
    if (getCurrentEnvironment(environmentId)?.use_v2_feature_versioning) {
      await saveVersionedState(
        projectId,
        environmentId,
        flag,
        projectFlag,
        environmentFlag,
        segmentOverrides,
        mode,
      )
      finishSaving()
      return true
    }
    const overrides = await syncSegmentOverrides(
      environmentId,
      segmentOverrides || [],
    )
    const [res] = await Promise.all([
      mode === 'VALUE'
        ? saveValue(environmentId, flag, projectFlag, environmentFlag)
        : Promise.resolve(undefined),
      mode === 'SEGMENT' && segmentOverrides
        ? saveSegmentValues(overrides, environmentFlag)
        : Promise.resolve(undefined),
    ])
    if (res && projectFlag.id !== undefined) {
      getStore().dispatch(
        environmentFlagSaved({ featureId: projectFlag.id, featureState: res }),
      )
    }
    invalidateFeatureLists()
    finishSaving()
    return true
  } catch (e) {
    await failSaving(e)
    return false
  }
}
