import { FeatureState } from 'common/types/responses'
import { getFeatureStateStatus } from 'components/CompareFeatures/featureStateStatus'

const featureState: FeatureState = {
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
}

describe('getFeatureStateStatus', () => {
  it.each`
    data            | isError  | expected
    ${featureState} | ${true}  | ${'error'}
    ${undefined}    | ${true}  | ${'error'}
    ${undefined}    | ${false} | ${'loading'}
    ${null}         | ${false} | ${'missing'}
    ${featureState} | ${false} | ${'ready'}
  `('returns $expected', ({ data, expected, isError }) => {
    expect(getFeatureStateStatus({ data, isError })).toBe(expected)
  })
})
