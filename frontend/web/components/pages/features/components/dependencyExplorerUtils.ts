import { FeatureEnvironmentDependencyState } from 'common/types/responses'
import type { EdgeChangeStatus, EdgeKey } from './dependencyDraft'
import { edgeKey } from './dependencyDraft'
import type { LayoutEdge } from './environmentDependencyLayout'

// The parts of a graph the filters read, live or drafted.
export type ExplorerGraph = {
  edges: LayoutEdge[]
  features?: FeatureEnvironmentDependencyState[]
}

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
  graph: ExplorerGraph,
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

export function filterDependencyEdgesAdvanced<E extends LayoutEdge>(
  edges: E[],
  filter: DependencyExplorerFilter,
  graph: ExplorerGraph,
  search: string,
  states: Map<number, FeatureEnvironmentDependencyState>,
): E[] {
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
  if (filter === 'prerequisites') {
    return next.filter((edge) =>
      matchesExplorerFilter(edge.prerequisite.id, filter, graph, states),
    )
  }
  if (filter === 'dependents') {
    return next.filter((edge) =>
      matchesExplorerFilter(edge.feature.id, filter, graph, states),
    )
  }
  return next.filter(
    (edge) =>
      matchesExplorerFilter(edge.feature.id, filter, graph, states) ||
      matchesExplorerFilter(edge.prerequisite.id, filter, graph, states),
  )
}

export function prerequisitesSatisfied(
  featureId: number,
  edges: LayoutEdge[],
  states: Map<number, FeatureEnvironmentDependencyState>,
): { satisfied: number; total: number } {
  const prereqIds = [
    ...new Set(
      edges
        .filter((e) => e.feature.id === featureId)
        .map((e) => e.prerequisite.id),
    ),
  ]
  if (!prereqIds.length) {
    return { satisfied: 0, total: 0 }
  }
  let satisfied = 0
  for (const id of prereqIds) {
    const st = states.get(id)
    if (st?.configured_enabled === true) {
      satisfied += 1
    }
  }
  return { satisfied, total: prereqIds.length }
}

export function countNoun(
  count: number,
  singular: string,
  plural: string,
): string {
  return `${count} ${count === 1 ? singular : plural}`
}

export function configuredLabel(configured: boolean | null | undefined): string {
  if (configured === true) {
    return 'On'
  }
  if (configured === false) {
    return 'Off'
  }
  return 'Unknown'
}

export type ExplorerTablePrerequisite = {
  id: number
  name: string
  satisfied: boolean
  effective: EffectiveDependencyStatus
}

export type ExplorerTableDependent = {
  id: number
  name: string
  effective: EffectiveDependencyStatus
}

export type ExplorerTableRole = 'dependent' | 'prerequisite' | 'both'

export type ExplorerTableRow = {
  id: number
  name: string
  prerequisiteNames: string[]
  prerequisites: ExplorerTablePrerequisite[]
  dependents: ExplorerTableDependent[]
  satisfied: number
  totalPrereqs: number
  configured: boolean | null
  effective: EffectiveDependencyStatus
  dependentCount: number
  graphDependentCount: number
  role: ExplorerTableRole
}

export function explorerTableRole(
  totalPrereqs: number,
  graphDependentCount: number,
): ExplorerTableRole {
  if (totalPrereqs > 0 && graphDependentCount > 0) return 'both'
  if (graphDependentCount > 0) return 'prerequisite'
  return 'dependent'
}

export function explorerTableRoleLabel(role: ExplorerTableRole): string {
  switch (role) {
    case 'both':
      return 'Dependent · Prerequisite'
    case 'prerequisite':
      return 'Prerequisite'
    case 'dependent':
    default:
      return 'Dependent'
  }
}

const EFFECTIVE_SORT: Record<EffectiveDependencyStatus, number> = {
  blocked: 1,
  disabled: 2,
  enabled: 0,
  unknown: 3,
}

export type ExplorerTableSortKey =
  | 'name'
  | 'role'
  | 'prerequisites'
  | 'dependents'
  | 'effective'
  | 'configured'

export function sortExplorerTableRows(
  rows: ExplorerTableRow[],
  key: ExplorerTableSortKey,
  direction: 'asc' | 'desc',
): ExplorerTableRow[] {
  const sign = direction === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    let cmp = 0
    switch (key) {
      case 'name':
        cmp = a.name.localeCompare(b.name)
        break
      case 'role':
        cmp = a.role.localeCompare(b.role)
        break
      case 'prerequisites':
        cmp = a.totalPrereqs - b.totalPrereqs
        break
      case 'dependents':
        cmp = a.graphDependentCount - b.graphDependentCount
        break
      case 'effective':
        cmp = EFFECTIVE_SORT[a.effective] - EFFECTIVE_SORT[b.effective]
        break
      case 'configured':
        cmp =
          Number(a.configured ?? -1) - Number(b.configured ?? -1)
        break
      default:
        cmp = 0
    }
    return cmp * sign || a.name.localeCompare(b.name)
  })
}

export function buildExplorerTableRows(
  edges: LayoutEdge[],
  states: Map<number, FeatureEnvironmentDependencyState>,
): ExplorerTableRow[] {
  const ids = new Set<number>()
  for (const edge of edges) {
    ids.add(edge.feature.id)
    ids.add(edge.prerequisite.id)
  }
  const rows: ExplorerTableRow[] = []
  for (const id of ids) {
    const state = states.get(id)
    const prereqEdges = edges.filter((e) => e.feature.id === id)
    const prerequisites: ExplorerTablePrerequisite[] = [
      ...new Map(
        prereqEdges.map((e) => [e.prerequisite.id, e.prerequisite.name]),
      ).entries(),
    ].map(([prerequisiteId, name]) => {
      const state = states.get(prerequisiteId)
      return {
        effective: state?.effective_status ?? 'unknown',
        id: prerequisiteId,
        name,
        satisfied: state?.configured_enabled === true,
      }
    })
    const dependentEdges = edges.filter((e) => e.prerequisite.id === id)
    const dependents: ExplorerTableDependent[] = [
      ...new Map(
        dependentEdges.map((edge) => [
          edge.feature.id,
          {
            effective:
              states.get(edge.feature.id)?.effective_status ?? 'unknown',
            id: edge.feature.id,
            name: edge.feature.name,
          },
        ]),
      ).values(),
    ]
    const sat = prerequisitesSatisfied(id, edges, states)
    const graphDependentCount = dependents.length
    const nameFromEdges =
      prereqEdges[0]?.feature.name ??
      edges.find((e) => e.prerequisite.id === id)?.prerequisite.name
    rows.push({
      id,
      name: state?.name ?? nameFromEdges ?? String(id),
      prerequisiteNames: prerequisites.map((p) => p.name),
      prerequisites,
      dependents,
      graphDependentCount,
      role: explorerTableRole(sat.total, graphDependentCount),
      satisfied: sat.satisfied,
      totalPrereqs: sat.total,
      configured: state?.configured_enabled ?? null,
      effective: state?.effective_status ?? 'unknown',
      dependentCount: state?.dependent_count ?? graphDependentCount,
    })
  }
  rows.sort((a, b) => a.name.localeCompare(b.name))
  return rows
}

export function isPrerequisiteFeaturePanel(
  featureId: number,
  edges: LayoutEdge[],
  edgeStatus: (key: EdgeKey) => EdgeChangeStatus,
): boolean {
  const prerequisites = edges.filter((edge) => edge.feature.id === featureId)
  const dependents = edges.filter((edge) => edge.prerequisite.id === featureId)
  const activePrerequisites = prerequisites.filter(
    (edge) => edgeStatus(edgeKey(featureId, edge.prerequisite.id)) !== 'removed',
  )
  const activeDependents = dependents.filter(
    (edge) => edgeStatus(edgeKey(edge.feature.id, edge.prerequisite.id)) !== 'removed',
  )
  return activeDependents.length > 0 && activePrerequisites.length === 0
}