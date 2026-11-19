import {
  getIdentityOverrideId,
  getToggleBody,
} from 'components/feature-override/identityOverride'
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

const resolvedState: IdentityFeatureState = {
  enabled: true,
  feature: { id: 7, name: 'banner', type: 'STANDARD' },
  feature_state_value: 'segment',
  overridden_by: 'SEGMENT',
  segment: null,
}

describe('getIdentityOverrideId', () => {
  it('returns the id of a Core override', () => {
    expect(getIdentityOverrideId(featureState({ id: 2, identity: 5 }))).toBe(2)
  })

  it('returns the uuid of an Edge override', () => {
    expect(
      getIdentityOverrideId(
        featureState({
          featurestate_uuid: 'edge-uuid',
          id: 0,
          identity_uuid: 'identity-uuid',
        }),
      ),
    ).toBe('edge-uuid')
  })

  it('ignores states that are not the identity override', () => {
    expect(getIdentityOverrideId(featureState({}))).toBeUndefined()
    expect(getIdentityOverrideId(resolvedState)).toBeUndefined()
    expect(getIdentityOverrideId(null)).toBeUndefined()
  })
})

describe('getToggleBody', () => {
  const environmentState = featureState({ enabled: true })

  it('flips an existing override', () => {
    expect(
      getToggleBody({
        environmentState,
        featureId: 7,
        override: featureState({
          enabled: false,
          feature_state_value: 'mine',
          identity: 5,
        }),
      }),
    ).toEqual({ enabled: true, feature: 7, feature_state_value: 'mine' })
  })

  it('creates an override from the environment state', () => {
    expect(
      getToggleBody({
        environmentState,
        featureId: 7,
        override: resolvedState,
      }),
    ).toEqual({
      enabled: false,
      feature: 7,
      feature_state_value: 'environment',
    })
  })
})
