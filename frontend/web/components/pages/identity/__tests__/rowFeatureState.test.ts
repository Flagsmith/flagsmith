import { getRowFeatureState } from 'components/pages/identity/rowFeatureState'
import type { FeatureState, IdentityFeatureState } from 'common/types/responses'

const featureState = (overrides: Partial<FeatureState>): FeatureState => ({
  created_at: '2026-01-01T00:00:00Z',
  enabled: false,
  environment: 1,
  environment_feature_version: '',
  feature: 7,
  feature_state_value: 'environment',
  id: 1,
  multivariate_feature_state_values: [],
  updated_at: '2026-01-01T00:00:00Z',
  uuid: 'uuid',
  ...overrides,
})

const resolvedState = (
  featureId: number,
  value: string,
): IdentityFeatureState => ({
  enabled: true,
  feature: { id: featureId, name: 'banner', type: 'STANDARD' },
  feature_state_value: value,
  overridden_by: 'SEGMENT',
  segment: null,
})

const environmentState = featureState({})

describe('getRowFeatureState', () => {
  it('shows the override with the value the identity resolves to', () => {
    const override = featureState({ enabled: true, id: 2, identity: 5 })
    expect(
      getRowFeatureState({
        environmentState,
        featureId: 7,
        override,
        resolvedState: resolvedState(7, 'variation'),
      }),
    ).toEqual({ ...override, feature_state_value: 'variation' })
  })

  it('shows what the identity is served when there is no override', () => {
    expect(
      getRowFeatureState({
        environmentState,
        featureId: 7,
        resolvedState: resolvedState(7, 'segment'),
      }),
    ).toEqual({
      ...environmentState,
      enabled: true,
      feature_state_value: 'segment',
    })
  })

  it('ignores a resolved state for another feature with the same name', () => {
    expect(
      getRowFeatureState({
        environmentState,
        featureId: 7,
        resolvedState: resolvedState(8, 'other'),
      }),
    ).toBe(environmentState)
  })

  it('falls back to the environment state', () => {
    expect(getRowFeatureState({ environmentState, featureId: 7 })).toBe(
      environmentState,
    )
  })
})
