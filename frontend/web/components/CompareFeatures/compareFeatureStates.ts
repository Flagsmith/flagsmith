import { FeatureState } from 'common/types/responses'
import { hasMultivariateChange } from 'common/utils/compareMultivariate'

export type FeatureStateMatch = {
  sameEnabled: boolean
  sameValue: boolean
}

// Rows that match the compared environment are faded, so differences stand out
export const compareFeatureStates = (
  featureState: FeatureState | null | undefined,
  compareTo: FeatureState | null | undefined,
): FeatureStateMatch => {
  if (!featureState || !compareTo) {
    return { sameEnabled: false, sameValue: false }
  }
  return {
    sameEnabled: featureState.enabled === compareTo.enabled,
    sameValue:
      featureState.feature_state_value === compareTo.feature_state_value &&
      !hasMultivariateChange(featureState, compareTo),
  }
}
