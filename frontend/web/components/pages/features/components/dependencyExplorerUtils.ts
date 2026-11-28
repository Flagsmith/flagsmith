import {
  DependencyEdge,
  EnvironmentDependencyGraph,
  FeatureEnvironmentDependencyState,
} from 'common/types/responses'

export type DependencyExplorerFilter =
  | 'all'
  | 'connected'
  | 'blocked'
  | 'enabled'
  | 'disabled'
  | 'prerequisites'
  | 'dependents'

export type EffectiveDependencyStatus =
  | 'enabled'
  | 'disabled'
  | 'blocked'
  | 'unknown'

export function featureStateMap(
  features: FeatureEnvironmentDependencyState[] | undefined,
): Map<number, FeatureEnvironmentDependencyState> {
  return new Map((features ?? []).map((f) => [f.id, f]))
}

export function statusLabel(status: EffectiveDependencyStatus): string {
  switch (status) {
    case 'enabled':
      return 'Enabled'
    case 'disabled':
      return 'Disabled'
    case 'blocked':
      return 'Blocked'
    case 'unknown':
    default:
      return 'Unknown'
  }
}

export function statusBadgeClass(status: EffectiveDependencyStatus): string {
  switch (status) {
    case 'enabled':
      return 'badge-success'
    case 'disabled':
      return 'badge-secondary'
    case 'blocked':
      return 'badge-warning'
    case 'unknown':
    default:
      return 'badge-light text-dark'
  }
}

export function matchesExplorerFilter(
  featureId: number,
  filter: DependencyExplorerFilter,
  graph: EnvironmentDependencyGraph,
  states: Map<number, FeatureEnvironmentDependencyState>,
): boolean {
  const state = states.get(featureId)
  const connectedIds = new Set<number>()
  const prereqIds = new Set<number>()
  const dependentIds = new Set<number>()
  for (const edge of graph.edges) {
    connectedIds.add(edge.feature.id)
    connectedIds.add(edge.prerequisite.id)
    prereqIds.add(edge.prerequisite.id)
    dependentIds.add(edge.feature.id)
  }
  switch (filter) {
    case 'all':
      return true
    case 'connected':
      return connectedIds.has(featureId)
    case 'blocked':
      return state?.effective_status === 'blocked'
    case 'enabled':
      return state?.effective_status === 'enabled'
    case 'disabled':
      return state?.effective_status === 'disabled'
    case 'prerequisites':
      return prereqIds.has(featureId)
    case 'dependents':
      return dependentIds.has(featureId)
    default:
      return true
  }
}

export function filterDependencyEdgesAdvanced(
  edges: DependencyEdge[],
  filter: DependencyExplorerFilter,
  graph: EnvironmentDependencyGraph,
  search: string,
  states: Map<number, FeatureEnvironmentDependencyState>,
): DependencyEdge[] {
  const q = search.trim().toLowerCase()
  let next = edges
  if (q) {
    const idsMatching = new Set(
      (graph.features ?? [])
        .filter((f) => f.name.toLowerCase().includes(q))
        .map((f) => f.id),
    )
    const expanded = new Set(idsMatching)
    for (const edge of edges) {
      if (idsMatching.has(edge.feature.id)) {
        expanded.add(edge.prerequisite.id)
      }
      if (idsMatching.has(edge.prerequisite.id)) {
        expanded.add(edge.feature.id)
      }
    }
    next = next.filter(
      (edge) =>
        expanded.has(edge.feature.id) && expanded.has(edge.prerequisite.id),
    )
  }
  if (filter === 'all') {
    return next
  }
  return next.filter(
    (edge) =>
      matchesExplorerFilter(edge.feature.id, filter, graph, states) ||
      matchesExplorerFilter(edge.prerequisite.id, filter, graph, states),
  )
}

export function prerequisitesSatisfied(
  featureId: number,
  edges: DependencyEdge[],
  states: Map<number, FeatureEnvironmentDependencyState>,
): { satisfied: number; total: number } {
  const prereqIds = edges
    .filter((e) => e.feature.id === featureId)
    .map((e) => e.prerequisite.id)
  if (!prereqIds.length) {
    return { satisfied: 0, total: 0 }
  }
  let satisfied = 0
  for (const id of prereqIds) {
    const st = states.get(id)
    if (st?.effective_status === 'enabled') {
      satisfied += 1
    }
  }
  return { satisfied, total: prereqIds.length }
}