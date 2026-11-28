import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { filterPalette, planAfterCreatedFeature } from '../explorerCreate'
import { edgeKey } from '../dependencyDraft'

const features: FeatureEnvironmentDependencyState[] = [
  {
    configured_enabled: true,
    dependent_count: 0,
    effective_status: 'enabled',
    id: 1,
    name: 'payment_v2',
    prerequisite_count: 0,
  },
  {
    configured_enabled: false,
    dependent_count: 0,
    effective_status: 'disabled',
    id: 2,
    name: 'fraud_detection',
    prerequisite_count: 0,
  },
]

describe('feature palette inventory filters', () => {
  it('finds features by case-insensitive name', () => {
    expect(
      filterPalette(features, 'PAY', new Set(), 'all').map((f) => f.id),
    ).toEqual([1])
  })

  it('separates flags already in relationships from those only on the canvas', () => {
    const connected = filterPalette(features, '', new Set([1]), 'connected')
    const loose = filterPalette(features, '', new Set([1]), 'unconnected')
    expect(connected.map((f) => f.name)).toEqual(['payment_v2'])
    expect(loose.map((f) => f.name)).toEqual(['fraud_detection'])
  })
})

describe('create-from-explorer follow-up', () => {
  const ok = { ok: true as const }
  const no = { ok: false as const, message: 'not allowed' }

  it('places a created flag without adding a relationship', () => {
    expect(
      planAfterCreatedFeature(9, {}, false, () => ok, () => ok),
    ).toEqual({ kind: 'place' })
  })

  it('adds a draft relationship when creating from a connection', () => {
    expect(
      planAfterCreatedFeature(
        9,
        { fromId: 1 },
        true,
        () => ok,
        () => ok,
      ),
    ).toEqual({ kind: 'add', featureId: 1, prerequisiteId: 9 })
  })

  it('does not auto-apply; reconnect stays a draft edge rewrite', () => {
    const key = edgeKey(1, 2)
    expect(
      planAfterCreatedFeature(
        9,
        { fromId: 1, reconnectKey: key },
        true,
        () => ok,
        () => ok,
      ),
    ).toEqual({ kind: 'reconnect', key, prerequisiteId: 9 })
  })

  it('refuses an illegal draft after the flag already exists', () => {
    expect(
      planAfterCreatedFeature(
        9,
        { fromId: 1 },
        true,
        () => no,
        () => ok,
      ),
    ).toEqual({ kind: 'refused', message: 'not allowed' })
  })
})
