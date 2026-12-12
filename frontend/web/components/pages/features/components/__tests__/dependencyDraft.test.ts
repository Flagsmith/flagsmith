import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import {
  checkConnect,
  checkReconnect,
  computeEffectiveStatuses,
  diffDraft,
  diffStatuses,
  draftFeatureStates,
  edgeChangeStatus,
  edgeKey,
  editingEdges,
  hasDiverged,
  parseEdgeKey,
  pendingCount,
  reconnectedKey,
  toChangeItems,
} from '../dependencyDraft'

const feature = (
  id: number,
  name: string,
  configured_enabled: boolean | null,
): FeatureEnvironmentDependencyState => ({
  configured_enabled,
  dependent_count: 0,
  effective_status: 'unknown',
  id,
  name,
  prerequisite_count: 0,
})

const EXPRESS = 1
const PAYMENT = 2
const NEW_CHECKOUT = 3
const FRAUD = 4
const DISCOUNT = 5
const MYSTERY = 6

const features = [
  feature(EXPRESS, 'express_checkout', true),
  feature(PAYMENT, 'payment_v2', true),
  feature(NEW_CHECKOUT, 'new_checkout', false),
  feature(FRAUD, 'fraud_detection', true),
  feature(DISCOUNT, 'discount_engine', false),
  feature(MYSTERY, 'mystery', null),
]

const names = new Map(features.map((f) => [f.id, f.name]))
const nameOf = (id: number) => names.get(id) ?? String(id)

const live = new Set([
  edgeKey(EXPRESS, PAYMENT),
  edgeKey(EXPRESS, NEW_CHECKOUT),
])

describe('editingEdges', () => {
  it('includes pending additions and removals for the graph', () => {
    const draft = new Set([
      edgeKey(EXPRESS, PAYMENT),
      edgeKey(FRAUD, PAYMENT),
    ])

    const edges = editingEdges(live, draft, nameOf)

    expect(edges.map((e) => edgeKey(e.feature.id, e.prerequisite.id))).toEqual(
      expect.arrayContaining([
        edgeKey(EXPRESS, PAYMENT),
        edgeKey(FRAUD, PAYMENT),
        edgeKey(EXPRESS, NEW_CHECKOUT),
      ]),
    )
    expect(edgeChangeStatus(live, draft, edgeKey(EXPRESS, NEW_CHECKOUT))).toBe(
      'removed',
    )
  })
})

describe('edge keys', () => {
  it('round-trips a key', () => {
    expect(parseEdgeKey(edgeKey(12, 34))).toEqual({
      featureId: 12,
      prerequisiteId: 34,
    })
  })
})

describe('diffDraft', () => {
  it('reports additions and removals against the live graph', () => {
    const draft = new Set([edgeKey(EXPRESS, PAYMENT), edgeKey(FRAUD, PAYMENT)])

    const changes = diffDraft(live, draft)

    expect(changes).toEqual({
      additions: [{ featureId: FRAUD, prerequisiteId: PAYMENT }],
      removals: [{ featureId: EXPRESS, prerequisiteId: NEW_CHECKOUT }],
    })
    expect(pendingCount(changes)).toBe(2)
    expect(toChangeItems(changes.additions)).toEqual([
      { feature_id: FRAUD, prerequisite_feature_id: PAYMENT },
    ])
  })

  it('forgets an edge added then removed', () => {
    const draft = new Set(live)
    draft.add(edgeKey(FRAUD, PAYMENT))
    draft.delete(edgeKey(FRAUD, PAYMENT))

    expect(pendingCount(diffDraft(live, draft))).toBe(0)
  })

  it('forgets an edge removed then restored', () => {
    const draft = new Set(live)
    draft.delete(edgeKey(EXPRESS, PAYMENT))
    draft.add(edgeKey(EXPRESS, PAYMENT))

    expect(pendingCount(diffDraft(live, draft))).toBe(0)
  })

  it('labels each edge by change', () => {
    const draft = new Set([edgeKey(EXPRESS, PAYMENT), edgeKey(FRAUD, PAYMENT)])

    expect(edgeChangeStatus(live, draft, edgeKey(EXPRESS, PAYMENT))).toBe(
      'live',
    )
    expect(edgeChangeStatus(live, draft, edgeKey(FRAUD, PAYMENT))).toBe('added')
    expect(edgeChangeStatus(live, draft, edgeKey(EXPRESS, NEW_CHECKOUT))).toBe(
      'removed',
    )
  })
})

describe('checkConnect', () => {
  it.each`
    description                            | from            | to              | code
    ${'a feature to itself'}               | ${FRAUD}        | ${FRAUD}        | ${'prerequisite_is_self'}
    ${'an existing edge'}                  | ${EXPRESS}      | ${PAYMENT}      | ${'dependency_exists'}
    ${'to a prerequisite with its own'}    | ${FRAUD}        | ${EXPRESS}      | ${'prerequisite_has_prerequisite'}
    ${'from a feature that is required'}   | ${PAYMENT}      | ${DISCOUNT}     | ${'feature_is_prerequisite'}
  `('refuses $description', ({ code, from, to }) => {
    const result = checkConnect(live, from, to, nameOf)

    expect(result.ok).toBe(false)
    expect(!result.ok && result.code).toBe(code)
  })

  it('accepts another prerequisite for a dependent', () => {
    expect(checkConnect(live, EXPRESS, DISCOUNT, nameOf)).toEqual({ ok: true })
  })

  it('accepts a prerequisite shared by another dependent', () => {
    expect(checkConnect(live, FRAUD, PAYMENT, nameOf)).toEqual({ ok: true })
  })

  it('explains the refusal by name', () => {
    const result = checkConnect(live, FRAUD, EXPRESS, nameOf)

    expect(!result.ok && result.message).toBe(
      '"express_checkout" already has a prerequisite "payment_v2". Dependencies are one layer deep.',
    )
  })
})

describe('computeEffectiveStatuses', () => {
  it('follows configured state and prerequisites', () => {
    const statuses = computeEffectiveStatuses(features, live)

    expect(statuses.get(EXPRESS)).toBe('blocked')
    expect(statuses.get(PAYMENT)).toBe('enabled')
    expect(statuses.get(NEW_CHECKOUT)).toBe('disabled')
    expect(statuses.get(MYSTERY)).toBe('unknown')
  })

  it('blocks a dependent whose prerequisite state is unknown', () => {
    const statuses = computeEffectiveStatuses(
      features,
      new Set([edgeKey(FRAUD, MYSTERY)]),
    )

    expect(statuses.get(FRAUD)).toBe('blocked')
  })
})

describe('diffStatuses', () => {
  it('adding an unsatisfied prerequisite blocks an enabled feature', () => {
    const offPayment = features.map((f) =>
      f.id === PAYMENT ? { ...f, configured_enabled: false } : f,
    )
    const draft = new Set([...live, edgeKey(FRAUD, PAYMENT)])

    const impact = diffStatuses(offPayment, live, draft)

    expect(impact.newlyBlocked).toEqual([
      {
        after: 'blocked',
        before: 'enabled',
        id: FRAUD,
        name: 'fraud_detection',
      },
    ])
  })

  it('removing the unsatisfied prerequisite unblocks a feature', () => {
    const draft = new Set([edgeKey(EXPRESS, PAYMENT)])

    const impact = diffStatuses(features, live, draft)

    expect(impact.newlyUnblocked).toEqual([
      {
        after: 'enabled',
        before: 'blocked',
        id: EXPRESS,
        name: 'express_checkout',
      },
    ])
    expect(impact.stillBlocked).toBe(0)
  })

  it('never reports a feature configured off as changed', () => {
    const draft = new Set([...live, edgeKey(DISCOUNT, NEW_CHECKOUT)])

    const impact = diffStatuses(features, live, draft)

    expect(impact.transitions).toEqual([])
    expect(impact.stillBlocked).toBe(1)
  })
})

describe('draftFeatureStates', () => {
  it('recounts relationships against the draft', () => {
    const draft = new Set([edgeKey(EXPRESS, PAYMENT), edgeKey(FRAUD, PAYMENT)])

    const states = draftFeatureStates(features, draft)

    expect(states.find((s) => s.id === PAYMENT)?.dependent_count).toBe(2)
    expect(states.find((s) => s.id === EXPRESS)?.prerequisite_count).toBe(1)
    expect(states.find((s) => s.id === EXPRESS)?.effective_status).toBe(
      'enabled',
    )
  })
})

describe('hasDiverged', () => {
  it('detects edges added or removed by someone else', () => {
    expect(hasDiverged(live, new Set(live))).toBe(false)
    expect(hasDiverged(live, new Set([edgeKey(EXPRESS, PAYMENT)]))).toBe(true)
    expect(
      hasDiverged(live, new Set([edgeKey(EXPRESS, PAYMENT), edgeKey(4, 2)])),
    ).toBe(true)
  })
})

describe('checkReconnect', () => {
  it('allows pointing a dependent at another prerequisite', () => {
    const key = edgeKey(EXPRESS, NEW_CHECKOUT)

    expect(checkReconnect(live, key, DISCOUNT, nameOf)).toEqual({ ok: true })
    expect(reconnectedKey(key, DISCOUNT)).toBe(edgeKey(EXPRESS, DISCOUNT))
  })

  it('judges the new edge without the one it replaces', () => {
    // Dropping the end back where it was is not a duplicate of itself.
    const key = edgeKey(EXPRESS, PAYMENT)

    expect(checkReconnect(live, key, PAYMENT, nameOf)).toEqual({ ok: true })
  })

  it('refuses a prerequisite that has its own prerequisite', () => {
    const result = checkReconnect(
      new Set([...live, edgeKey(FRAUD, DISCOUNT)]),
      edgeKey(FRAUD, DISCOUNT),
      EXPRESS,
      nameOf,
    )

    expect(!result.ok && result.code).toBe('prerequisite_has_prerequisite')
  })

  it('refuses a duplicate of another prerequisite of the same dependent', () => {
    const result = checkReconnect(
      live,
      edgeKey(EXPRESS, NEW_CHECKOUT),
      PAYMENT,
      nameOf,
    )

    expect(!result.ok && result.code).toBe('dependency_exists')
  })
})
