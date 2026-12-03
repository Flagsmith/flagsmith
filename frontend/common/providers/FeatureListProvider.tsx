import { FC, ReactNode, useMemo } from 'react'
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
import { useSaveContext } from 'common/hooks/useSaveContext'
import type { SaveContext } from 'common/features/save/shared'

// Binds a save function to the store, so callers leave out its first argument.
const bind =
  <A extends unknown[], R>(
    ctx: SaveContext,
    fn: (ctx: SaveContext, ...args: A) => R,
  ) =>
  (...args: A) =>
    fn(ctx, ...args)

const bindActions = (ctx: SaveContext) => ({
  createChangeRequest: bind(ctx, createChangeRequest),
  createFlag: bind(ctx, createFlag),
  editFeatureSegments: bind(ctx, editFeatureSegments),
  editFeatureSettings: bind(ctx, editFeatureSettings),
  editFeatureValue: bind(ctx, editFeatureValue),
  environmentHasFlag: (
    id: number,
    environmentFlags?: Record<number, unknown>,
  ) => !!environmentFlags && id in environmentFlags,
  saveVariationValues: bind(ctx, saveVariationValues),
  toggleFlag: bind(ctx, toggleFlag),
})

export type FeatureListActions = ReturnType<typeof bindActions>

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
  const saveContext = useSaveContext()
  const actions = useMemo(() => bindActions(saveContext), [saveContext])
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
