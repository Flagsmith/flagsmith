import { FC, ReactNode } from 'react'
import {
  createChangeRequest,
  createFlag,
  editFeatureSegments,
  editFeatureSettings,
  editFeatureValue,
  saveVariationValues,
  toggleFlag,
} from 'common/features/save/actions'
import {
  useFeatureList,
  useOnFeatureSaved,
  useOnFeatureSaveFailed,
} from 'common/hooks/useFeatureList'
import { useCurrentProject } from 'common/hooks/useCurrentProject'
import { FeatureSavedPayload } from 'common/featureListSlice'

const actions = {
  createChangeRequest,
  createFlag,
  editFeatureSegments,
  editFeatureSettings,
  editFeatureValue,
  environmentHasFlag: (
    id: number,
    environmentFlags?: Record<number, unknown>,
  ) => !!environmentFlags && id in environmentFlags,
  saveVariationValues,
  toggleFlag,
}

export type FeatureListActions = typeof actions

type FeatureListProviderProps = {
  children: (
    state: ReturnType<typeof useFeatureList> & {
      maxFeaturesAllowed: number | null | undefined
      projectFlags: ReturnType<typeof useFeatureList>['features']
      totalFeatures: number | undefined
    },
    featureActions: FeatureListActions,
  ) => ReactNode
  onError?: (error: unknown) => void
  onSave?: (payload: FeatureSavedPayload) => void
}

// Render-prop access to the feature saves, for class components.
const FeatureListProvider: FC<FeatureListProviderProps> = ({
  children,
  onError,
  onSave,
}) => {
  const state = useFeatureList()
  const project = useCurrentProject()
  useOnFeatureSaved((payload) => onSave?.(payload))
  useOnFeatureSaveFailed((error) => onError?.(error))
  return (
    <>
      {children(
        {
          ...state,
          maxFeaturesAllowed: project?.max_features_allowed,
          projectFlags: state.features,
          totalFeatures: project?.total_features,
        },
        actions,
      )}
    </>
  )
}

export default FeatureListProvider
