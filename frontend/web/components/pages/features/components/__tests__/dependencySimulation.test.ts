import {
  analyzeSimulationImpact,
  simulatedFeatureStates,
} from '../dependencySimulation'
import type { FeatureEnvironmentDependencyState } from 'common/types/responses'
import { edgeKey } from '../dependencyDraft'

const PAYMENT = 10
const EXPRESS = 3
const INSTALLMENT = 5

const features: FeatureEnvironmentDependencyState[] = [
  {
    configured_enabled: true,
    dependent_count: 2,
    effective_status: 'enabled',
    id: PAYMENT,
    name: 'payment_v2',
    prerequisite_count: 0,
  },
  {
    configured_enabled: true,
    dependent_count: 0,
    effective_status: 'enabled',
    id: EXPRESS,
    name: 'express_checkout',
    prerequisite_count: 1,
  },
  {
    configured_enabled: false,
    dependent_count: 0,
    effective_status: 'disabled',
    id: INSTALLMENT,
    name: 'installment_payments',
    prerequisite_count: 1,
  },
]

const edges = new Set([edgeKey(EXPRESS, PAYMENT), edgeKey(INSTALLMENT, PAYMENT)])

describe('dependencySimulation', () => {
  it('marks dependents newly blocked when a prerequisite is simulated off', () => {
    const impact = analyzeSimulationImpact(features, edges, { [PAYMENT]: false })
    expect(impact.newlyBlocked.map((f) => f.name)).toEqual(['express_checkout'])
    expect(impact.newlyBlocked).toHaveLength(1)
    const express = simulatedFeatureStates(features, edges, { [PAYMENT]: false }).find(
      (f) => f.id === EXPRESS,
    )
    expect(express?.effective_status).toBe('blocked')
  })

  it('does not classify configured-off dependents as newly blocked', () => {
    const impact = analyzeSimulationImpact(features, edges, { [PAYMENT]: false })
    expect(impact.newlyBlocked.some((f) => f.id === INSTALLMENT)).toBe(false)
  })

  it('drops overrides when simulated value matches live', () => {
    const impact = analyzeSimulationImpact(features, edges, { [PAYMENT]: true })
    expect(impact.modifiedCount).toBe(0)
    expect(impact.directChanges).toHaveLength(0)
  })
})