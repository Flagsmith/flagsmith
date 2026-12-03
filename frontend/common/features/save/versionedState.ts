import Project from 'common/project'
import Utils from 'common/utils/utils'
import data from 'common/data/base/_data'
import { getStore } from 'common/store'
import { environmentFlagSaved } from 'common/featureListSlice'
import { getEnvironmentIdFromKeyAsync } from 'common/hooks/useCurrentProject'
import { createAndSetFeatureVersion } from 'common/services/useFeatureVersion'
import { getVersionFeatureState } from 'common/services/useVersionFeatureState'
import { FeatureState } from 'common/types/responses'
import {
  convertSegmentOverrideToFeatureState,
  FeatureDraft,
  getFeatureList,
  SegmentOverrideDraft,
  withStoredVariationIds,
} from './shared'

const saveVersionedSegments = async (
  projectId: number,
  environmentId: string,
  featureId: number,
  segmentOverrides: SegmentOverrideDraft[] | null,
) => {
  const id = await getEnvironmentIdFromKeyAsync(projectId, environmentId)
  const version = await createAndSetFeatureVersion(getStore(), {
    environmentId: id,
    featureId,
    featureStates: (segmentOverrides || []).map((override, i) =>
      convertSegmentOverrideToFeatureState(override, i),
    ),
    projectId,
  })
  if (version.error) throw version.error
  const states = await getVersionFeatureState(getStore(), {
    environmentId: id,
    featureId,
    sha: version.data.version_sha,
  })
  const environmentState = states.data?.find(
    (v: FeatureState) => !v.feature_segment,
  )
  const current = getFeatureList().environmentFlags?.[featureId]
  if (environmentState && current) {
    getStore().dispatch(
      environmentFlagSaved({
        featureId,
        featureState: {
          ...current,
          ...environmentState,
          feature_state_value: Utils.featureStateToValue(
            environmentState.feature_state_value,
          ),
        },
      }),
    )
  }
}

const saveVersionedValue = async (
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  featureId: number,
  environmentFlag: any,
) => {
  const stored = await data.get(
    `${Project.api}environments/${environmentId}/featurestates/${environmentFlag.id}/`,
  )
  const id = await getEnvironmentIdFromKeyAsync(projectId, environmentId)
  const version = await createAndSetFeatureVersion(getStore(), {
    environmentId: id,
    featureId,
    featureStates: [
      {
        ...environmentFlag,
        enabled: flag.default_enabled,
        feature_state_value:
          flag.initial_value === '' ? null : flag.initial_value,
        multivariate_feature_state_values: withStoredVariationIds(
          stored.multivariate_feature_state_values,
          environmentFlag,
        ),
      },
    ],
    projectId,
  })
  if (version.error) {
    // Multivariate options are saved separately at the project level, so an
    // unchanged environment state is not a failure.
    if (
      'message' in version.error &&
      version.error.message === 'Feature contains no changes'
    ) {
      return
    }
    throw version.error
  }
  const featureState = version.data.feature_states[0].data
  getStore().dispatch(
    environmentFlagSaved({
      featureId,
      featureState: {
        ...featureState,
        feature_state_value: Utils.featureStateToValue(
          featureState.feature_state_value,
        ),
      },
    }),
  )
}

export const saveVersionedState = async (
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
  projectFlag: FeatureDraft,
  environmentFlag: any,
  segmentOverrides: SegmentOverrideDraft[] | null,
  mode: 'VALUE' | 'SEGMENT',
) => {
  const featureId = projectFlag.id
  if (featureId === undefined) return
  if (mode !== 'VALUE') {
    return saveVersionedSegments(
      projectId,
      environmentId,
      featureId,
      segmentOverrides,
    )
  }
  if (environmentFlag) {
    return saveVersionedValue(
      projectId,
      environmentId,
      flag,
      featureId,
      environmentFlag,
    )
  }
  return data.post(
    `${Project.api}environments/${environmentId}/featurestates/`,
    {
      ...flag,
      enabled: false,
      environment: environmentId,
      feature: projectFlag,
    },
  )
}
