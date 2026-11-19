import { FeatureState, IdentityFeatureState } from 'common/types/responses'

type RowFeatureStateArgs = {
  featureId: number
  environmentState: FeatureState
  override?: FeatureState
  // From the identity's resolved list, which is keyed by feature name
  resolvedState?: IdentityFeatureState
}

// The state a feature row shows for an identity: its own override, else what
// segments resolve to, else the environment default
export const getRowFeatureState = ({
  environmentState,
  featureId,
  override,
  resolvedState,
}: RowFeatureStateArgs): FeatureState => {
  // The resolved list is keyed by name, so confirm it is the same feature
  const resolved =
    resolvedState?.feature.id === featureId ? resolvedState : undefined
  if (override) {
    // A multivariate override stores the control value, the resolved state
    // carries the variation the identity actually gets
    return {
      ...override,
      feature_state_value: resolved?.feature_state_value ?? null,
    }
  }
  if (resolved) {
    // The resolved list has its own shape, so carry what the identity is
    // served over onto the environment state
    return {
      ...environmentState,
      enabled: resolved.enabled,
      feature_state_value: resolved.feature_state_value,
    }
  }
  return environmentState
}
