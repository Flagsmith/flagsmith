import { DependencyChangeItem } from 'common/types/requests'
import {
  DependencyEdge,
  FeatureEnvironmentDependencyState,
} from 'common/types/responses'
import { EffectiveDependencyStatus } from './dependencyExplorerUtils'

// Pure helpers for editing dependencies as a local draft. The live graph is
// never mutated: a draft is a set of edge keys compared against it.

// `${dependentId}->${prerequisiteId}`
export type EdgeKey = string

export type DraftEdge = { featureId: number; prerequisiteId: number }

export type EdgeChangeStatus = 'live' | 'added' | 'removed'

export type PendingChanges = {
  additions: DraftEdge[]
  removals: DraftEdge[]
}

export type ConnectRefusalCode =
  | 'prerequisite_is_self'
  | 'dependency_exists'
  | 'prerequisite_has_prerequisite'
  | 'feature_is_prerequisite'

export type ConnectCheck =
  | { ok: true }
  | { ok: false; code: ConnectRefusalCode; message: string }

export type StateTransition = {
  id: number
  name: string
  before: EffectiveDependencyStatus
  after: EffectiveDependencyStatus
}

export type DraftImpact = {
  transitions: StateTransition[]
  newlyBlocked: StateTransition[]
  newlyUnblocked: StateTransition[]
  stillBlocked: number
  unchanged: number
}

export const edgeKey = (featureId: number, prerequisiteId: number): EdgeKey =>
  `${featureId}->${prerequisiteId}`

export const parseEdgeKey = (key: EdgeKey): DraftEdge => {
  const [featureId, prerequisiteId] = key.split('->').map(Number)
  return { featureId, prerequisiteId }
}

export const edgeKeysOf = (
  edges: Pick<DependencyEdge, 'feature' | 'prerequisite'>[],
): Set<EdgeKey> =>
  new Set(edges.map((edge) => edgeKey(edge.feature.id, edge.prerequisite.id)))

const sortEdges = (edges: DraftEdge[]) =>
  [...edges].sort(
    (a, b) => a.featureId - b.featureId || a.prerequisiteId - b.prerequisiteId,
  )

// Adding then removing an edge, or the reverse, leaves nothing pending.
export const diffDraft = (
  live: Set<EdgeKey>,
  draft: Set<EdgeKey>,
): PendingChanges => ({
  additions: sortEdges(
    [...draft].filter((key) => !live.has(key)).map(parseEdgeKey),
  ),
  removals: sortEdges(
    [...live].filter((key) => !draft.has(key)).map(parseEdgeKey),
  ),
})

export const pendingCount = (changes: PendingChanges) =>
  changes.additions.length + changes.removals.length

export const toChangeItems = (edges: DraftEdge[]): DependencyChangeItem[] =>
  edges.map((edge) => ({
    feature_id: edge.featureId,
    prerequisite_feature_id: edge.prerequisiteId,
  }))

export const edgeChangeStatus = (
  live: Set<EdgeKey>,
  draft: Set<EdgeKey>,
  key: EdgeKey,
): EdgeChangeStatus => {
  if (live.has(key) && !draft.has(key)) return 'removed'
  if (!live.has(key) && draft.has(key)) return 'added'
  return 'live'
}

export const draftEdges = (draft: Set<EdgeKey>): DraftEdge[] =>
  [...draft].map(parseEdgeKey)

// Mirrors the API's one-layer rule, so a refusal can be explained before the
// user applies. The API stays the authority and validates again.
export const checkConnect = (
  draft: Set<EdgeKey>,
  featureId: number,
  prerequisiteId: number,
  nameOf: (featureId: number) => string,
): ConnectCheck => {
  if (featureId === prerequisiteId) {
    return {
      code: 'prerequisite_is_self',
      message: 'A feature cannot depend on itself.',
      ok: false,
    }
  }
  if (draft.has(edgeKey(featureId, prerequisiteId))) {
    return {
      code: 'dependency_exists',
      message: `"${nameOf(featureId)}" already depends on "${nameOf(
        prerequisiteId,
      )}".`,
      ok: false,
    }
  }
  const edges = draftEdges(draft)
  const prerequisiteOfPrerequisite = edges.find(
    (edge) => edge.featureId === prerequisiteId,
  )
  if (prerequisiteOfPrerequisite) {
    return {
      code: 'prerequisite_has_prerequisite',
      message: `"${nameOf(prerequisiteId)}" already has a prerequisite "${nameOf(
        prerequisiteOfPrerequisite.prerequisiteId,
      )}". Dependencies are one layer deep.`,
      ok: false,
    }
  }
  const dependentOfFeature = edges.find(
    (edge) => edge.prerequisiteId === featureId,
  )
  if (dependentOfFeature) {
    return {
      code: 'feature_is_prerequisite',
      message: `"${nameOf(featureId)}" is already a prerequisite for "${nameOf(
        dependentOfFeature.featureId,
      )}". Dependencies are one layer deep.`,
      ok: false,
    }
  }
  return { ok: true }
}

// Moving an edge's prerequisite end is removing it then adding another, so
// the new edge is checked against the draft without the old one. The API
// applies removals first, so the swap never passes through an invalid graph.
export const checkReconnect = (
  draft: Set<EdgeKey>,
  key: EdgeKey,
  prerequisiteId: number,
  nameOf: (featureId: number) => string,
): ConnectCheck => {
  const { featureId } = parseEdgeKey(key)
  const without = new Set(draft)
  without.delete(key)
  return checkConnect(without, featureId, prerequisiteId, nameOf)
}

export const reconnectedKey = (key: EdgeKey, prerequisiteId: number) =>
  edgeKey(parseEdgeKey(key).featureId, prerequisiteId)

// Same rules as the API's `_effective_dependency_status`: environment-level
// configuration only, no identity or segment overrides.
export const computeEffectiveStatuses = (
  features: FeatureEnvironmentDependencyState[],
  edges: Set<EdgeKey>,
): Map<number, EffectiveDependencyStatus> => {
  const configuredById = new Map(
    features.map((feature) => [feature.id, feature.configured_enabled]),
  )
  const prerequisitesById = new Map<number, number[]>()
  for (const edge of draftEdges(edges)) {
    prerequisitesById.set(edge.featureId, [
      ...(prerequisitesById.get(edge.featureId) ?? []),
      edge.prerequisiteId,
    ])
  }
  const statuses = new Map<number, EffectiveDependencyStatus>()
  for (const feature of features) {
    const configured = feature.configured_enabled
    if (configured === null || configured === undefined) {
      statuses.set(feature.id, 'unknown')
    } else if (!configured) {
      statuses.set(feature.id, 'disabled')
    } else {
      const prerequisites = prerequisitesById.get(feature.id) ?? []
      const satisfied = prerequisites.every(
        (id) => configuredById.get(id) === true,
      )
      statuses.set(feature.id, satisfied ? 'enabled' : 'blocked')
    }
  }
  return statuses
}

// The explorer's per-feature state, recomputed against a draft.
export const draftFeatureStates = (
  features: FeatureEnvironmentDependencyState[],
  edges: Set<EdgeKey>,
): FeatureEnvironmentDependencyState[] => {
  const statuses = computeEffectiveStatuses(features, edges)
  const parsed = draftEdges(edges)
  return features.map((feature) => ({
    ...feature,
    dependent_count: parsed.filter((edge) => edge.prerequisiteId === feature.id)
      .length,
    effective_status: statuses.get(feature.id) ?? 'unknown',
    prerequisite_count: parsed.filter((edge) => edge.featureId === feature.id)
      .length,
  }))
}

export const diffStatuses = (
  features: FeatureEnvironmentDependencyState[],
  live: Set<EdgeKey>,
  draft: Set<EdgeKey>,
): DraftImpact => {
  const before = computeEffectiveStatuses(features, live)
  const after = computeEffectiveStatuses(features, draft)
  const transitions: StateTransition[] = []
  let stillBlocked = 0
  let unchanged = 0
  for (const feature of features) {
    const was = before.get(feature.id) ?? 'unknown'
    const now = after.get(feature.id) ?? 'unknown'
    if (was === now) {
      unchanged += 1
      if (now === 'blocked') stillBlocked += 1
      continue
    }
    transitions.push({ after: now, before: was, id: feature.id, name: feature.name })
  }
  transitions.sort((a, b) => a.name.localeCompare(b.name))
  return {
    newlyBlocked: transitions.filter((t) => t.after === 'blocked'),
    newlyUnblocked: transitions.filter(
      (t) => t.before === 'blocked' && t.after === 'enabled',
    ),
    stillBlocked,
    transitions,
    unchanged,
  }
}

// Whether the live graph moved on since the draft started from it.
export const hasDiverged = (
  snapshot: Set<EdgeKey>,
  latest: Set<EdgeKey>,
): boolean =>
  snapshot.size !== latest.size || [...snapshot].some((key) => !latest.has(key))

// Edges to draw while editing: the draft plus pending removals, struck out.
export const editingEdges = (
  live: Set<EdgeKey>,
  draft: Set<EdgeKey>,
  nameOf: (featureId: number) => string,
) =>
  [...new Set([...live, ...draft])].map((key) => {
    const { featureId, prerequisiteId } = parseEdgeKey(key)
    return {
      feature: { id: featureId, name: nameOf(featureId) },
      prerequisite: { id: prerequisiteId, name: nameOf(prerequisiteId) },
    }
  })
