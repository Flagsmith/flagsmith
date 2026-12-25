import { FeatureState } from 'common/types/responses'
import { getFeatureStateResult } from 'components/CompareFeatures/utils/featureStateResult'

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

describe('getFeatureStateResult', () => {
  it.each`
    data            | isError  | expected
    ${featureState} | ${true}  | ${{ status: 'error' }}
    ${undefined}    | ${true}  | ${{ status: 'error' }}
    ${undefined}    | ${false} | ${{ status: 'loading' }}
    ${null}         | ${false} | ${{ status: 'missing' }}
    ${featureState} | ${false} | ${{ data: featureState, status: 'ready' }}
  `('returns $expected.status', ({ data, expected, isError }) => {
    expect(getFeatureStateResult({ data, isError })).toEqual(expected)
  })
})
