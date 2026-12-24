import { FeatureState } from 'common/types/responses'
import { compareFeatureStates } from 'components/CompareFeatures/compareFeatureStates'

const featureState = (overrides: Partial<FeatureState> = {}): FeatureState => ({
  created_at: '2026-01-01T00:00:00Z',
  enabled: true,
  environment: 1,
  environment_feature_version: '',
  feature: 1,
  feature_state_value: 'a',
  id: 1,
  multivariate_feature_state_values: [],
  updated_at: '2026-01-01T00:00:00Z',
  uuid: 'uuid',
  ...overrides,
})

describe('compareFeatureStates', () => {
  it.each`
    left                                          | right             | sameEnabled | sameValue
    ${featureState()}                             | ${featureState()} | ${true}     | ${true}
    ${featureState({ enabled: false })}           | ${featureState()} | ${false}    | ${true}
    ${featureState({ feature_state_value: 'b' })} | ${featureState()} | ${true}     | ${false}
    ${undefined}                                  | ${featureState()} | ${false}    | ${false}
    ${featureState()}                             | ${undefined}      | ${false}    | ${false}
    ${null}                                       | ${featureState()} | ${false}    | ${false}
  `(
    'returns sameEnabled $sameEnabled and sameValue $sameValue',
    ({ left, right, sameEnabled, sameValue }) => {
      expect(compareFeatureStates(left, right)).toEqual({
        sameEnabled,
        sameValue,
      })
    },
  )
})
