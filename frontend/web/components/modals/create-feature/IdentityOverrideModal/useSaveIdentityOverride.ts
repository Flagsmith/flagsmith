import {
  useCreateIdentityFeatureStateMutation,
  useUpdateIdentityFeatureStateMutation,
} from 'common/services/useIdentityFeatureState'
import { FeatureState, ProjectFlag } from 'common/types/responses'
import {
  getEditedOverrideValue,
  getIdentityOverrideId,
} from 'components/feature-override/identityOverride'
import API from 'project/api'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'

type SaveArgs = {
  identityId: string
  projectFlag: ProjectFlag
  environmentState: FeatureState
  // The state the row showed, which is the identity's override if it has one
  stored: FeatureState
  edited: FeatureState
}

export const useSaveIdentityOverride = (environmentId: string) => {
  const [createOverride, createState] = useCreateIdentityFeatureStateMutation()
  const [updateOverride, updateState] = useUpdateIdentityFeatureStateMutation()

  const save = ({
    edited,
    environmentState,
    identityId,
    projectFlag,
    stored,
  }: SaveArgs) => {
    API.trackEvent(Constants.events.EDIT_USER_FEATURE)
    const value = getEditedOverrideValue({
      controlValue:
        projectFlag.environment_feature_state?.feature_state_value ?? null,
      edited,
      environmentState,
    })
    const body = {
      enabled: edited.enabled,
      feature: projectFlag.id,
      feature_state_value: Utils.getTypedValue(value, undefined, true),
      multivariate_feature_state_values:
        edited.multivariate_feature_state_values,
    }
    const featureStateId = getIdentityOverrideId(stored)
    return (
      featureStateId
        ? updateOverride({ body, environmentId, featureStateId, identityId })
        : createOverride({ body, environmentId, identityId })
    ).unwrap()
  }

  return {
    isError: createState.isError || updateState.isError,
    isSaving: createState.isLoading || updateState.isLoading,
    save,
  }
}
