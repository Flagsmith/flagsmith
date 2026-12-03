import flagsmith from '@flagsmith/flagsmith'
import keyBy from 'lodash/keyBy'
import API from 'project/api'
import Constants from 'common/constants'
import Project from 'common/project'
import data from 'common/data/base/_data'
import { getStore } from 'common/store'
import { featureListLoaded, projectFlagSaved } from 'common/featureListSlice'
import { getOrganisationList } from 'common/hooks/useCurrentOrganisation'
import { getOrganisationProjects } from 'common/hooks/useOrganisationData'
import { getCurrentEnvironment } from 'common/hooks/useCurrentProject'
import {
  createProjectFlag,
  updateProjectFlag,
} from 'common/services/useProjectFlag'
import {
  createMultivariateOption,
  saveMultivariateOptions,
} from 'common/services/useMultivariateOption'
import { featureSaveFailed } from 'common/featureListSlice'
import { MultivariateOption } from 'common/types/responses'
import {
  failSaving,
  FeatureDraft,
  finishSaving,
  getFeatureList,
  parseFlag,
  startSaving,
} from './shared'

let createdFirstFeature = false

const trackCreated = (
  projectId: number,
  flag: FeatureDraft,
  isFirst: boolean,
) => {
  const featureType = flag.multivariate_options?.length
    ? 'MULTIVARIATE'
    : 'STANDARD'
  if (isFirst) {
    createdFirstFeature = true
    flagsmith.setTrait('first_feature', 'true')
    API.trackEvent(Constants.events.CREATE_FIRST_FEATURE)
    flagsmith.trackEvent('first_feature_created', {
      metadata: { feature_type: featureType, project_id: projectId },
      value: flag.name,
    })
    window.lintrk?.('track', { conversion_id: 16798354 })
    return
  }
  flagsmith.trackEvent('feature_created', {
    metadata: {
      feature_type: featureType,
      project_id: projectId,
      total_feature_count: getFeatureList().features?.length ?? 0,
    },
    value: flag.name,
  })
}

export const createFeature = async (
  projectId: number,
  environmentId: string,
  flag: FeatureDraft,
) => {
  startSaving()
  API.trackEvent(Constants.events.CREATE_FEATURE)
  const { features } = getFeatureList()
  const isFirstFeature =
    !createdFirstFeature &&
    !flagsmith.getTrait('first_feature') &&
    getOrganisationList().length === 1 &&
    getOrganisationProjects()?.length === 1 &&
    !features?.length
  try {
    // Options are created one by one below, and values are sent as text.
    const { initial_value, multivariate_options: _options, ...rest } = flag
    const res = await createProjectFlag(getStore(), {
      body: {
        ...rest,
        ...(initial_value === undefined || initial_value === null
          ? {}
          : { initial_value: `${initial_value}` }),
        project: projectId,
        type: flag.multivariate_options?.length ? 'MULTIVARIATE' : 'STANDARD',
      },
      project_id: projectId,
    })
    if (res.error) throw res.error
    // Sequential so options get ascending ids in input order, which is
    // the order the UI displays.
    for (const v of flag.multivariate_options || []) {
      const mvRes = await createMultivariateOption(getStore(), {
        body: { ...v, feature: res.data.id },
        feature_id: res.data.id,
        project_id: projectId,
      })
      if (mvRes.error) throw mvRes.error
    }
    const list = await data.get(
      `${Project.api}projects/${projectId}/features/?environment=${
        getCurrentEnvironment(environmentId)?.id
      }&sort_field=created_date&sort_direction=DESC`,
    )
    getStore().dispatch(
      featureListLoaded({
        environmentFlags: keyBy(
          list.results.map((v: any) => ({
            ...v.environment_feature_state,
            feature: v.id,
          })),
          'feature',
        ),
        environmentId,
        features: list.results.map(parseFlag),
        projectId,
      }),
    )
    finishSaving({ createdFlag: flag.name })
    trackCreated(projectId, flag, isFirstFeature)
  } catch (e) {
    await failSaving(e)
  }
}

// Saves the feature's settings, which belong to every environment.
export const saveFeatureSettings = async (
  projectId: number,
  flag: FeatureDraft,
) => {
  // Users without CREATE_FEATURE permission can't save project settings.
  if (flag.skipSaveProjectFeature || flag.id === undefined) {
    finishSaving()
    return
  }
  startSaving()
  try {
    const res = await updateProjectFlag(getStore(), {
      body: flag,
      feature_id: flag.id,
      project_id: projectId,
    })
    if (res.error) {
      finishSaving({ error: res.error })
      return
    }
    getStore().dispatch(projectFlagSaved(parseFlag(flag)))
    finishSaving()
  } catch {
    finishSaving()
  }
}

// Saves the variations, keeping their order so the environment save that
// follows can match weights to the new ids. Resolves null when it failed.
export const saveVariations = async (
  projectId: number,
  flag: FeatureDraft,
): Promise<FeatureDraft | null> => {
  if (flag.skipSaveProjectFeature) {
    return { ...flag, skipSaveProjectFeature: undefined }
  }
  const original = getFeatureList().features?.find((v) => v.id === flag.id)
  // Standard flags carry no multivariate data, so skip the round trip.
  if (
    flag.id === undefined ||
    (!flag.multivariate_options?.length &&
      !(original ?? flag).multivariate_options?.length)
  ) {
    return flag
  }
  const res = await saveMultivariateOptions(getStore(), {
    feature_id: flag.id,
    multivariate_options: flag.multivariate_options || [],
    project_id: projectId,
  })
  if (res.error) {
    await failSaving(res.error)
    return null
  }
  if (res.data.errors) {
    getStore().dispatch(
      featureSaveFailed({ multivariate_options: res.data.errors }),
    )
    return null
  }
  const saved: MultivariateOption[] = res.data.multivariate_options
  return {
    ...flag,
    multivariate_options: (flag.multivariate_options || []).map(
      (v, i) => saved[i] ?? v,
    ),
  }
}
