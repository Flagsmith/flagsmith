import type { IdentityOverrideRef } from './identityOverride'
import { toast } from 'project/toast'
import {
  useCreateIdentityFeatureStateMutation,
  useDeleteIdentityFeatureStateMutation,
  useUpdateIdentityFeatureStateMutation,
} from 'common/services/useIdentityFeatureState'
import { FeatureState } from 'common/types/responses'
import API from 'project/api'
import Constants from 'common/constants'
import { getIdentityOverrideId, getToggleBody } from './identityOverride'

type ToggleArgs = {
  identityId: string
  environmentState: FeatureState
  featureId: number
  override: FeatureState | null | undefined
}

export const useIdentityOverrideActions = (environmentId: string) => {
  const [createOverride] = useCreateIdentityFeatureStateMutation()
  const [updateOverride] = useUpdateIdentityFeatureStateMutation()
  const [deleteOverride] = useDeleteIdentityFeatureStateMutation()

  const toggle = async ({ identityId, ...args }: ToggleArgs) => {
    API.trackEvent(Constants.events.EDIT_USER_FEATURE)
    const body = getToggleBody(args)
    const featureStateId = getIdentityOverrideId(args.override)
    const request = featureStateId
      ? updateOverride({ body, environmentId, featureStateId, identityId })
      : createOverride({ body, environmentId, identityId })
    try {
      await request.unwrap()
    } catch {
      toast('Failed to update the override', 'danger')
    }
  }

  const reset = async (
    identityId: string,
    override: IdentityOverrideRef | null | undefined,
  ) => {
    const featureStateId = getIdentityOverrideId(override)
    if (!featureStateId) return
    API.trackEvent(Constants.events.REMOVE_USER_FEATURE)
    try {
      await deleteOverride({
        environmentId,
        featureStateId,
        identityId,
      }).unwrap()
    } catch {
      toast('Failed to reset the override', 'danger')
    }
  }

  return { reset, toggle }
}
