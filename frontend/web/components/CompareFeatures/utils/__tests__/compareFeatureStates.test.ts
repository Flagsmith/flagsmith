import { FeatureState } from 'common/types/responses'
import { compareFeatureStates } from 'components/CompareFeatures/utils/compareFeatureStates'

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

const withAllocation = (percentage_allocation: number): FeatureState =>
  featureState({
    multivariate_feature_state_values: [
      { id: 1, multivariate_feature_option: 1, percentage_allocation },
    ],
  })

describe('compareFeatureStates', () => {
  it.each`
    left                                          | right                 | sameEnabled | sameValue
    ${featureState()}                             | ${featureState()}     | ${true}     | ${true}
    ${featureState({ enabled: false })}           | ${featureState()}     | ${false}    | ${true}
    ${featureState({ feature_state_value: 'b' })} | ${featureState()}     | ${true}     | ${false}
    ${withAllocation(60)}                         | ${withAllocation(40)} | ${true}     | ${false}
    ${withAllocation(50)}                         | ${withAllocation(50)} | ${true}     | ${true}
    ${undefined}                                  | ${featureState()}     | ${false}    | ${false}
    ${featureState()}                             | ${undefined}          | ${false}    | ${false}
    ${null}                                       | ${featureState()}     | ${false}    | ${false}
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
