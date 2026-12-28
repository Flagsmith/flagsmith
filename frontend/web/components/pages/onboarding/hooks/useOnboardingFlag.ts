import { useGetProjectFlagsQuery } from 'common/services/useProjectFlag'
import {
  useGetFeatureStatesQuery,
  useUpdateFeatureStateMutation,
} from 'common/services/useFeatureState'
import { useCreateAndSetFeatureVersionMutation } from 'common/services/useFeatureVersion'
import { Environment } from 'common/types/responses'
import Utils from 'common/utils/utils'
import { useFeatureRowState } from 'components/pages/features/hooks/useFeatureRowState'

// skipped: nothing was sent (a toggle is already saving, or the flag hasn't loaded).
export type OnboardingToggleResult = 'toggled' | 'failed' | 'skipped'

// Resolves the demo flag (by name, since bootstrap returns the name) and its
// Dev feature state, exposing a persisted toggle.
export const useOnboardingFlag = (
  environment: Environment | null,
  projectId: number | null,
  featureName: string,
) => {
  const {
    data: flags,
    isError: flagsFailed,
    refetch: refetchFlags,
  } = useGetProjectFlagsQuery({ project: `${projectId}` }, { skip: !projectId })
  const flag = flags?.results?.find((f) => f.name === featureName)

  const {
    data: states,
    isError: statesFailed,
    refetch: refetchStates,
  } = useGetFeatureStatesQuery(
    { environment: environment?.id, feature: flag?.id },
    { skip: !environment || !flag },
  )
  const state = states?.results?.[0]

  const [updateFeatureState] = useUpdateFeatureStateMutation()
  const [createAndSetFeatureVersion, versionState] =
    useCreateAndSetFeatureVersionMutation()

  // Optimistic (like the product row): displayEnabled flips instantly and
  // reverts on failure, instead of waiting on the update + refetch.
  const { displayEnabled, isLoading, revertToggle, startToggle } =
    useFeatureRowState(state?.enabled)

  const toggle = async (enabled: boolean): Promise<OnboardingToggleResult> => {
    if (
      !environment ||
      !flag ||
      !projectId ||
      !state ||
      !startToggle(enabled)
    ) {
      return 'skipped'
    }
    try {
      if (environment.use_v2_feature_versioning) {
        await createAndSetFeatureVersion({
          environmentApiKey: environment.api_key,
          environmentId: environment.id,
          featureId: flag.id,
          featureStates: [
            {
              ...state,
              enabled,
              feature_state_value: Utils.featureStateToValue(
                state.feature_state_value,
              ),
            },
          ],
          projectId,
        }).unwrap()
      } else {
        await updateFeatureState({
          body: { enabled },
          environmentFlagId: state.id,
          environmentId: environment.api_key,
        }).unwrap()
      }
      return 'toggled'
    } catch {
      revertToggle()
      toast('Couldn’t update your flag. Please try again.', 'danger')
      return 'failed'
    }
  }

  return {
    enabled: !!displayEnabled,
    // The flag's id, so the next-step cards can deep-link to its config.
    flagId: flag?.id ?? null,
    // The flag or its state couldn't load, so it can't be toggled.
    isError: flagsFailed || statesFailed,
    isToggling: isLoading || versionState.isLoading,
    ready: !!state,
    // The states query only runs once the flag is found.
    retry: () => (flagsFailed ? refetchFlags() : refetchStates()),
    toggle,
  }
}
