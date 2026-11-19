import { FC, ReactNode, useState } from 'react'
import {
  useCreateIdentityFeatureStateMutation,
  useUpdateIdentityFeatureStateMutation,
} from 'common/services/useIdentityFeatureState'
import {
  FeatureState,
  MultivariateFeatureStateValue,
  ProjectFlag,
} from 'common/types/responses'
import { getIdentityOverrideId } from 'components/feature-override/identityOverride'
import API from 'project/api'
import Constants from 'common/constants'
import Utils from 'common/utils/utils'

type EditFeatureValueArgs = {
  environmentId: string
  identity: string
  identityFlag: FeatureState & {
    multivariate_options?: MultivariateFeatureStateValue[]
  }
  projectFlag: ProjectFlag
}

type IdentityOverrideProviderProps = {
  onSave: () => void
  onError: (error: unknown) => void
  children: (
    state: { error: unknown; isSaving: boolean },
    actions: { editFeatureValue: (args: EditFeatureValueArgs) => void },
  ) => ReactNode
}

// Saves the feature modal's value as an identity override, in the same
// render prop shape as FeatureListProvider so the modal can swap between them
const IdentityOverrideProvider: FC<IdentityOverrideProviderProps> = ({
  children,
  onError,
  onSave,
}) => {
  const [createOverride, createState] = useCreateIdentityFeatureStateMutation()
  const [updateOverride, updateState] = useUpdateIdentityFeatureStateMutation()
  const [error, setError] = useState<unknown>(null)

  const editFeatureValue = async ({
    environmentId,
    identity,
    identityFlag,
    projectFlag,
  }: EditFeatureValueArgs) => {
    API.trackEvent(Constants.events.EDIT_USER_FEATURE)
    const body = {
      enabled: identityFlag.enabled,
      feature: projectFlag.id,
      feature_state_value: Utils.getTypedValue(
        identityFlag.feature_state_value,
        undefined,
        true,
      ),
      multivariate_feature_state_values: identityFlag.multivariate_options,
    }
    const featureStateId = getIdentityOverrideId(identityFlag)
    const request = featureStateId
      ? updateOverride({
          body,
          environmentId,
          featureStateId,
          identityId: identity,
        })
      : createOverride({ body, environmentId, identityId: identity })
    try {
      await request.unwrap()
      setError(null)
      onSave()
    } catch (e) {
      setError(e)
      onError(e)
    }
  }

  return (
    <>
      {children(
        { error, isSaving: createState.isLoading || updateState.isLoading },
        { editFeatureValue },
      )}
    </>
  )
}

export default IdentityOverrideProvider
