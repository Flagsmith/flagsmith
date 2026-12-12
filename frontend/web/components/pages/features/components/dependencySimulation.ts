/**
 * Client-side environment-level flag simulation.
 *
 * Architectural decision: simulation reuses the same rule as
 * `computeEffectiveStatuses` / API `_effective_dependency_status` — environment
 * configured ON/OFF and one-layer prerequisites (prerequisite configured ON).
 * No backend endpoint: the dependency graph payload already includes every
 * feature and relationship for the environment.
 */

import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import type { EffectiveDependencyStatus } from './dependencyExplorerUtils'
import {
  EdgeKey,
  draftEdges,
  edgeKey,
} from './dependencyDraft'

export type ConfiguredOverrides = Record<number, boolean>

export type SimulationCategory =
  | 'direct_change'
  | 'newly_blocked'
  | 'newly_unblocked'
  | 'remains_disabled'
  | 'remains_enabled'
  | 'already_blocked'
  | 'changed_blocking_reasons'
  | 'unknown'

export type SimulationFeatureImpact = {
  id: number
  name: string
  category: SimulationCategory
  liveConfigured: boolean | null
  simulatedConfigured: boolean | null
  liveEffective: EffectiveDependencyStatus
  simulatedEffective: EffectiveDependencyStatus
  liveUnsatisfiedPrerequisiteIds: number[]
  simulatedUnsatisfiedPrerequisiteIds: number[]
  reason: string
}

export type SimulationImpactAnalysis = {
  overrides: ConfiguredOverrides
  modifiedCount: number
  features: SimulationFeatureImpact[]
  newlyBlocked: SimulationFeatureImpact[]
  newlyUnblocked: SimulationFeatureImpact[]
  directChanges: SimulationFeatureImpact[]
  totalEffectiveChanges: number
  affectedFeatureIds: Set<number>
}

const configuredMap = (
  features: FeatureEnvironmentDependencyState[],
  overrides: ConfiguredOverrides,
): Map<number, boolean | null | undefined> => {
  const map = new Map<number, boolean | null | undefined>()
  for (const feature of features) {
    map.set(
      feature.id,
      feature.id in overrides
        ? overrides[feature.id]
        : feature.configured_enabled,
    )
  }
  return map
}

const prerequisitesByDependent = (edges: Set<EdgeKey>) => {
  const map = new Map<number, number[]>()
  for (const edge of draftEdges(edges)) {
    map.set(edge.featureId, [
      ...(map.get(edge.featureId) ?? []),
      edge.prerequisiteId,
    ])
  }
  return map
}

export const computeConfiguredEffectiveStatuses = (
  features: FeatureEnvironmentDependencyState[],
  edges: Set<EdgeKey>,
  configuredById: Map<number, boolean | null | undefined>,
): Map<number, EffectiveDependencyStatus> => {
  const prerequisites = prerequisitesByDependent(edges)
  const statuses = new Map<number, EffectiveDependencyStatus>()
  for (const feature of features) {
    const configured = configuredById.get(feature.id)
    if (configured === null || configured === undefined) {
      statuses.set(feature.id, 'unknown')
      continue
    }
    if (!configured) {
      statuses.set(feature.id, 'disabled')
      continue
    }
    const prereqs = prerequisites.get(feature.id) ?? []
    const satisfied = prereqs.every((id) => configuredById.get(id) === true)
    statuses.set(feature.id, satisfied ? 'enabled' : 'blocked')
  }
  return statuses
}

export const unsatisfiedPrerequisites = (
  featureId: number,
  edges: Set<EdgeKey>,
  configuredById: Map<number, boolean | null | undefined>,
): number[] => {
  const prereqs = prerequisitesByDependent(edges).get(featureId) ?? []
  return prereqs.filter((id) => configuredById.get(id) !== true)
}

export const simulatedFeatureStates = (
  liveFeatures: FeatureEnvironmentDependencyState[],
  edges: Set<EdgeKey>,
  overrides: ConfiguredOverrides,
): FeatureEnvironmentDependencyState[] => {
  const configuredById = configuredMap(liveFeatures, overrides)
  const statuses = computeConfiguredEffectiveStatuses(
    liveFeatures,
    edges,
    configuredById,
  )
  const parsed = draftEdges(edges)
  return liveFeatures.map((feature) => ({
    ...feature,
    configured_enabled:
      configuredById.get(feature.id) ?? feature.configured_enabled,
    dependent_count: parsed.filter((edge) => edge.prerequisiteId === feature.id)
      .length,
    effective_status: statuses.get(feature.id) ?? 'unknown',
    prerequisite_count: parsed.filter((edge) => edge.featureId === feature.id)
      .length,
  }))
}

const sameIds = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().every((id, i) => id === [...b].sort()[i])

export const analyzeSimulationImpact = (
  liveFeatures: FeatureEnvironmentDependencyState[],
  edges: Set<EdgeKey>,
  overrides: ConfiguredOverrides,
): SimulationImpactAnalysis => {
  const liveConfigured = configuredMap(liveFeatures, {})
  const simConfigured = configuredMap(liveFeatures, overrides)
  const liveEffective = computeConfiguredEffectiveStatuses(
    liveFeatures,
    edges,
    liveConfigured,
  )
  const simEffective = computeConfiguredEffectiveStatuses(
    liveFeatures,
    edges,
    simConfigured,
  )
  const features: SimulationFeatureImpact[] = []

  for (const feature of liveFeatures) {
    const liveEff = liveEffective.get(feature.id) ?? 'unknown'
    const simEff = simEffective.get(feature.id) ?? 'unknown'
    const liveCfg = liveConfigured.get(feature.id) ?? null
    const simCfg = simConfigured.get(feature.id) ?? null
    const liveUnsat = unsatisfiedPrerequisites(feature.id, edges, liveConfigured)
    const simUnsat = unsatisfiedPrerequisites(feature.id, edges, simConfigured)
    const directlyModified = feature.id in overrides

    let category: SimulationCategory = 'remains_enabled'
    let reason = 'No effective state change.'

    if (liveEff === 'unknown' || simEff === 'unknown') {
      category = 'unknown'
      reason = 'Insufficient environment configuration data.'
    } else if (directlyModified && simCfg !== liveCfg) {
      category = 'direct_change'
      reason = `Simulated configuration ${
        simCfg ? 'ON' : 'OFF'
      } (live ${liveCfg ? 'ON' : 'OFF'}).`
    } else if (liveEff === 'disabled' && simEff === 'disabled') {
      category = 'remains_disabled'
      reason = 'Remains configured off.'
    } else if (liveEff === 'enabled' && simEff === 'enabled') {
      category = 'remains_enabled'
      reason = 'Remains effectively enabled.'
    } else if (liveEff === 'blocked' && simEff === 'blocked') {
      if (!sameIds(liveUnsat, simUnsat)) {
        category = 'changed_blocking_reasons'
        reason = 'Still blocked; unsatisfied prerequisites changed.'
      } else {
        category = 'already_blocked'
        reason = 'Already blocked; prerequisites unchanged.'
      }
    } else if (liveEff === 'enabled' && simEff === 'blocked') {
      category = 'newly_blocked'
      reason = 'Prerequisites unsatisfied in simulation.'
    } else if (
      (liveEff === 'blocked' || liveEff === 'disabled') &&
      simEff === 'enabled'
    ) {
      category = 'newly_unblocked'
      reason = 'All prerequisites satisfied in simulation.'
    } else if (simEff === 'disabled' && liveEff !== 'disabled') {
      category = 'direct_change'
      reason = 'Effective state became disabled.'
    }

  // Spec: disabling a prerequisite must not count configured-off dependents as newly blocked.
    if (
      category === 'newly_blocked' &&
      (simCfg === false || liveCfg === false)
    ) {
      category = liveCfg === false ? 'remains_disabled' : 'remains_enabled'
      reason =
        liveCfg === false
          ? 'Remains configured off.'
          : 'Configured change handled separately.'
    }

    if (
      liveEff !== simEff ||
      category === 'direct_change' ||
      category === 'changed_blocking_reasons'
    ) {
      features.push({
        category,
        id: feature.id,
        liveConfigured: liveCfg ?? null,
        liveEffective: liveEff,
        liveUnsatisfiedPrerequisiteIds: liveUnsat,
        name: feature.name,
        reason,
        simulatedConfigured: simCfg ?? null,
        simulatedEffective: simEff,
        simulatedUnsatisfiedPrerequisiteIds: simUnsat,
      })
    }
  }

  const newlyBlocked = features.filter((f) => f.category === 'newly_blocked')
  const newlyUnblocked = features.filter((f) => f.category === 'newly_unblocked')
  const directChanges = features.filter((f) => f.category === 'direct_change')

  const affectedFeatureIds = new Set<number>(Object.keys(overrides).map(Number))
  for (const item of features) {
    if (item.liveEffective !== item.simulatedEffective) {
      affectedFeatureIds.add(item.id)
    }
  }
  for (const edge of draftEdges(edges)) {
    if (affectedFeatureIds.has(edge.featureId)) {
      affectedFeatureIds.add(edge.prerequisiteId)
    }
    if (affectedFeatureIds.has(edge.prerequisiteId)) {
      affectedFeatureIds.add(edge.featureId)
    }
  }

  const modifiedCount = Object.entries(overrides).filter(([id, value]) => {
    const live = liveFeatures.find((f) => f.id === Number(id))?.configured_enabled
    return value !== live
  }).length

  return {
    affectedFeatureIds,
    directChanges,
    features,
    modifiedCount,
    newlyBlocked,
    newlyUnblocked,
    overrides,
    totalEffectiveChanges: features.filter(
      (f) => f.liveEffective !== f.simulatedEffective,
    ).length,
  }
}

export const edgesForAffectedSubgraph = (
  allEdges: { feature: { id: number }; prerequisite: { id: number } }[],
  affectedIds: Set<number>,
) =>
  allEdges.filter(
    (edge) =>
      affectedIds.has(edge.feature.id) &&
      affectedIds.has(edge.prerequisite.id),
  )

export const edgeSatisfiedInSimulation = (
  featureId: number,
  prerequisiteId: number,
  configuredById: Map<number, boolean | null | undefined>,
) => configuredById.get(prerequisiteId) === true

export const simulationCategoryLabel = (category: SimulationCategory): string => {
  switch (category) {
    case 'direct_change':
      return 'Direct change'
    case 'newly_blocked':
      return 'Newly blocked'
    case 'newly_unblocked':
      return 'Newly unblocked'
    case 'already_blocked':
      return 'Already blocked'
    case 'changed_blocking_reasons':
      return 'Blocking reasons changed'
    case 'remains_disabled':
      return 'Remains disabled'
    case 'remains_enabled':
      return 'Unchanged'
    case 'unknown':
    default:
      return 'Unknown'
  }
}

export type SimulationTableRow = {
  id: number
  name: string
  liveConfigured: boolean | null
  simulatedConfigured: boolean | null
  liveEffective: EffectiveDependencyStatus
  simulatedEffective: EffectiveDependencyStatus
  category: SimulationCategory
  reason: string
  prereqSatisfied: string
}

export const buildSimulationTableRows = (
  liveFeatures: FeatureEnvironmentDependencyState[],
  edges: Set<EdgeKey>,
  impact: SimulationImpactAnalysis,
): SimulationTableRow[] => {
  const impactById = new Map(impact.features.map((f) => [f.id, f]))
  const configuredLive = configuredMap(liveFeatures, {})
  const configuredSim = configuredMap(liveFeatures, impact.overrides)
  return [...liveFeatures]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map((feature) => {
      const item = impactById.get(feature.id)
      const total =
        prerequisitesByDependent(edges).get(feature.id)?.length ?? 0
      const liveUnsat = unsatisfiedPrerequisites(
        feature.id,
        edges,
        configuredLive,
      ).length
      const simUnsat = unsatisfiedPrerequisites(
        feature.id,
        edges,
        configuredSim,
      ).length
      const prereqSatisfied =
        total > 0 ? `${total - simUnsat}/${total}` : '—'
      const liveEff =
        item?.liveEffective ??
        (feature.effective_status as EffectiveDependencyStatus)
      const simEff =
        item?.simulatedEffective ??
        (feature.effective_status as EffectiveDependencyStatus)
      return {
        category: item?.category ?? 'remains_enabled',
        id: feature.id,
        liveConfigured: feature.configured_enabled,
        liveEffective: liveEff,
        name: feature.name,
        prereqSatisfied,
        reason: item?.reason ?? 'No effective state change.',
        simulatedConfigured:
          configuredSim.get(feature.id) ?? feature.configured_enabled,
        simulatedEffective: simEff,
      }
    })
}

export const dependentImpactsForPrerequisite = (
  prerequisiteId: number,
  edges: Set<EdgeKey>,
  impact: SimulationImpactAnalysis,
): SimulationFeatureImpact[] => {
  const dependentIds = draftEdges(edges)
    .filter((edge) => edge.prerequisiteId === prerequisiteId)
    .map((edge) => edge.featureId)
  const idSet = new Set(dependentIds)
  return impact.features.filter((item) => idSet.has(item.id))
}