import cloneDeep from 'lodash/cloneDeep'
import API from 'project/api'
import Constants from 'common/constants'
import Project from 'common/project'
import Utils from 'common/utils/utils'
import data from 'common/data/base/_data'
import { getStore } from 'common/store'
import { getCurrentEnvironment } from 'common/hooks/useCurrentProject'
import { getFeatureStateCrud } from 'common/services/useFeatureVersion'
import { getFeatureStates } from 'common/services/useFeatureState'
import { getSegments } from 'common/services/useSegment'
import {
  actionChangeRequest,
  changeRequestService,
  updateChangeRequest,
} from 'common/services/useChangeRequest'
import { Req } from 'common/types/requests'
import { ChangeRequest, FeatureState } from 'common/types/responses'
import {
  convertSegmentOverrideToFeatureState,
  failSaving,
  FeatureDraft,
  finishSaving,
  SegmentOverrideDraft,
  startSaving,
} from './shared'

export type ChangeRequestDraft = Req['createChangeRequest'] & {
  featureStateId?: number
  id?: number
  ignore_conflicts?: boolean
}

// The change sets a versioned environment needs, from what differs between
// the edited states and the stored ones.
const getChangeSets = async (
  projectId: number,
  flag: FeatureDraft,
  featureId: number,
  environmentFlag: any,
  segmentOverrides: SegmentOverrideDraft[] | null,
  changeRequest: ChangeRequestDraft,
) => {
  const res = await getFeatureStates(
    getStore(),
    { environment: environmentFlag.environment, feature: featureId },
    { forceRefetch: true },
  )
  const segments = await getSegments(getStore(), {
    include_feature_specific: true,
    page_size: 1000,
    projectId,
  })
  const featureStates: FeatureState[] = (segmentOverrides || [])
    .map((override, i) =>
      convertSegmentOverrideToFeatureState(override, i, changeRequest),
    )
    .concat([
      {
        ...environmentFlag,
        enabled: flag.default_enabled,
        feature_state_value: flag.initial_value,
        live_from: flag.live_from,
      },
    ])
  const version = getFeatureStateCrud(
    featureStates.map((v) => ({
      ...v,
      // The endpoint returns an object for feature_state_value, not the value.
      feature_state_value: Utils.valueToFeatureState(v.feature_state_value),
    })),
    res.data?.results ?? [],
    segments.data?.results,
  )
  const {
    feature_states_to_create,
    feature_states_to_update,
    segment_ids_to_delete_overrides,
  } = version
  if (
    !feature_states_to_create &&
    !feature_states_to_update &&
    !segment_ids_to_delete_overrides
  ) {
    return undefined
  }
  return [
    {
      feature: featureId,
      feature_states_to_create: feature_states_to_create || undefined,
      feature_states_to_update: feature_states_to_update || undefined,
      live_from: changeRequest.live_from || new Date().toISOString(),
      segment_ids_to_delete_overrides:
        segment_ids_to_delete_overrides || undefined,
    },
  ]
}

// The saved request's weights come back as stored, so put the edited ones
// back before it is updated again.
const withEditedWeights = (
  updated: ChangeRequest,
  multivariateOptions: any[],
): ChangeRequest => {
  const state = updated.feature_states?.[0]
  if (!state) return updated
  const values = state.multivariate_feature_state_values.map((v: any) => {
    const matching = multivariateOptions.find(
      (m) =>
        (v.multivariate_feature_option || v.id) ===
        (m.multivariate_feature_option || m.id),
    )
    if (!matching) return v
    return {
      ...v,
      percentage_allocation:
        typeof matching.percentage_allocation === 'number'
          ? matching.percentage_allocation
          : matching.default_percentage_allocation,
    }
  })
  return {
    ...updated,
    feature_states: [
      { ...state, multivariate_feature_state_values: values },
      ...updated.feature_states.slice(1),
    ],
  }
}

const afterSave = async (
  updated: ChangeRequest,
  shouldUpdate: boolean,
  commit: boolean,
  ignoreConflicts: boolean | undefined,
) => {
  if (shouldUpdate || (commit && ignoreConflicts)) {
    await updateChangeRequest(
      getStore(),
      commit && ignoreConflicts
        ? { ...updated, ignore_conflicts: true }
        : updated,
    )
  }
  if (!commit) {
    getStore().dispatch(
      changeRequestService.util.invalidateTags(['ChangeRequest']),
    )
    return
  }
  const res = await actionChangeRequest(getStore(), {
    actionType: 'commit',
    id: `${updated.id}`,
  })
  if ('error' in res) {
    toast('The change request was saved but could not be published', 'danger')
  }
}

export const saveChangeRequest = async (
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  _environmentFlag: any,
  segmentOverrides: SegmentOverrideDraft[] | null,
  changeRequest: ChangeRequestDraft,
  commit: boolean,
) => {
  const environmentFlag = cloneDeep(_environmentFlag)
  startSaving()
  try {
    API.trackEvent(Constants.events.EDIT_FEATURE)
    const featureId = projectFlag.id
    if (featureId === undefined) throw new Error('The feature has no id')
    const isVersioned =
      !!getCurrentEnvironment(environmentId)?.use_v2_feature_versioning
    const changeSets = isVersioned
      ? await getChangeSets(
          projectId,
          flag,
          featureId,
          environmentFlag,
          segmentOverrides,
          changeRequest,
        )
      : undefined
    // Fails when the feature state is gone, before a request is made for it.
    await data.get(
      `${Project.api}environments/${environmentId}/featurestates/${environmentFlag.id}/`,
    )
    const {
      approvals,
      featureStateId,
      ignore_conflicts,
      multivariate_options,
      ...changeRequestData
    } = changeRequest
    const req = {
      approvals: approvals.filter((u) => Object.keys(u).includes('user')),
      change_sets: changeSets,
      feature_states: isVersioned
        ? []
        : [
            {
              enabled: flag.default_enabled,
              feature: featureId,
              feature_state_value: Utils.valueToFeatureState(
                flag.initial_value ?? null,
              ),
              id: featureStateId,
              live_from: changeRequest.live_from || new Date().toISOString(),
            },
          ],
      group_assignments: approvals.filter((g) =>
        Object.keys(g).includes('group'),
      ),
      ...changeRequestData,
    }
    const saved: ChangeRequest = req.id
      ? await data.put(
          `${Project.api}features/workflows/change-requests/${req.id}/`,
          req,
        )
      : await data.post(
          `${Project.api}environments/${environmentId}/create-change-request/`,
          req,
        )
    const shouldUpdateMv = !!multivariate_options && !!saved.feature_states?.[0]
    const updated = shouldUpdateMv
      ? withEditedWeights(saved, multivariate_options)
      : saved
    void afterSave(updated, shouldUpdateMv, commit, ignore_conflicts)
    finishSaving({
      changeRequest: true,
      isCreate: true,
      updatedChangeRequest: updated,
    })
  } catch (e) {
    await failSaving(e)
  }
}
