import { IdentityFeatureStateBody } from 'common/types/requests'
import { FeatureState, FlagsmithValue } from 'common/types/responses'
import { hasUnmatchedIdentityOverride } from 'common/utils/multivariate'

// Only the identity's own override has an id to update or delete. A segment
// or environment state shown on the row does not belong to the identity.
// What identifies an override; core and edge each send part of it.
export type IdentityOverrideRef = Pick<
  FeatureState,
  'id' | 'identity_uuid' | 'featurestate_uuid'
> & { identity?: unknown }

export const getIdentityOverrideId = (
  state: IdentityOverrideRef | null | undefined,
): number | string | undefined => {
  if (!state) return undefined
  if (!state.identity && !state.identity_uuid) return undefined
  return state.id || state.featurestate_uuid
}

// Flips the override, or creates one from the environment state
export const getToggleBody = ({
  environmentState,
  featureId,
  override,
}: {
  environmentState: FeatureState
  featureId: number
  override: FeatureState | null | undefined
}): IdentityFeatureStateBody => {
  const source =
    getIdentityOverrideId(override) && override ? override : environmentState
  return {
    enabled: !source.enabled,
    feature: featureId,
    feature_state_value: source.feature_state_value,
  }
}

// A multivariate override is stored as the control value plus a variation at
// 100%, so it normally saves the control value. An override made before the
// flag became multivariate keeps its own value, which re-syncing would destroy.
export const getEditedOverrideValue = ({
  controlValue,
  edited,
  environmentState,
}: {
  controlValue: FlagsmithValue
  edited: FeatureState
  environmentState: FeatureState
}): FlagsmithValue => {
  const isMultivariate =
    !!environmentState.multivariate_feature_state_values?.length
  const keepsOwnValue = hasUnmatchedIdentityOverride({
    controlValue,
    overrideValue: edited.feature_state_value ?? null,
    variationOverrides: edited.multivariate_feature_state_values,
  })
  if (isMultivariate && !keepsOwnValue) {
    return environmentState.feature_state_value
  }
  const value = edited.feature_state_value
  return typeof value === 'string' ? value.trim() : value
}
