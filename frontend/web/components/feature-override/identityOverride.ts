import { IdentityFeatureStateBody } from 'common/types/requests'
import { FeatureState, IdentityFeatureState } from 'common/types/responses'

export type RowFeatureState = FeatureState | IdentityFeatureState

// Feature states from the resolved list carry the whole feature, the others its id
const isFeatureState = (state: RowFeatureState): state is FeatureState =>
  typeof state.feature === 'number'

// Only the identity's own override has an id to update or delete. A segment
// or environment state shown on the row does not belong to the identity.
export const getIdentityOverrideId = (
  state: RowFeatureState | null | undefined,
): number | string | undefined => {
  if (!state || !isFeatureState(state)) return undefined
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
  override: RowFeatureState | null | undefined
}): IdentityFeatureStateBody => {
  const source =
    getIdentityOverrideId(override) && override ? override : environmentState
  return {
    enabled: !source.enabled,
    feature: featureId,
    feature_state_value: source.feature_state_value,
  }
}
