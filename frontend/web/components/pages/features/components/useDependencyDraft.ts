import { useEffect, useMemo, useRef, useState } from 'react'
import {
  useApplyEnvironmentDependencyChangesMutation,
  useLazyGetEnvironmentDependencyGraphQuery,
} from 'common/services/useFeatureDependency'
import {
  DependencyChangesErrorDetail,
  EnvironmentDependencyGraph,
} from 'common/types/responses'
import {
  EdgeKey,
  checkConnect,
  checkReconnect,
  diffDraft,
  diffStatuses,
  draftFeatureStates,
  edgeChangeStatus,
  edgeKey,
  edgeKeysOf,
  editingEdges,
  hasDiverged,
  pendingCount,
  reconnectedKey,
  toChangeItems,
} from './dependencyDraft'

export type ApplyFailure =
  | { kind: 'conflict' }
  | { kind: 'refused'; message: string; edge?: EdgeKey }

type EditSession = {
  // The live edges the draft started from, to detect other users' changes.
  snapshot: Set<EdgeKey>
  draft: Set<EdgeKey>
  // Earlier and undone drafts, newest last.
  past: Set<EdgeKey>[]
  future: Set<EdgeKey>[]
}

const HISTORY_LIMIT = 100

const sameEdges = (a: Set<EdgeKey>, b: Set<EdgeKey>) =>
  a.size === b.size && [...a].every((key) => b.has(key))

const startSession = (
  edges: Set<EdgeKey>,
  draft = new Set(edges),
): EditSession => ({
  draft,
  future: [],
  past: [],
  snapshot: edges,
})

const refusalOf = (error: unknown): ApplyFailure => {
  const data = (error as { data?: DependencyChangesErrorDetail } | undefined)
    ?.data
  const operation = data?.operation
  return {
    edge: operation
      ? edgeKey(operation.feature_id, operation.prerequisite_feature_id)
      : undefined,
    kind: 'refused',
    message:
      data?.message ??
      'Could not apply the dependency changes. Nothing was changed.',
  }
}

export const useDependencyDraft = (
  environmentId: string,
  graph: EnvironmentDependencyGraph | undefined,
) => {
  const [session, setSession] = useState<EditSession | null>(null)
  const [failure, setFailure] = useState<ApplyFailure | null>(null)
  const applyGeneration = useRef(0)
  const [fetchLatest] = useLazyGetEnvironmentDependencyGraphQuery()
  const [applyChanges, { isLoading: isApplying }] =
    useApplyEnvironmentDependencyChangesMutation()

  useEffect(() => {
    setSession(null)
    setFailure(null)
    applyGeneration.current += 1
  }, [environmentId])

  const live = useMemo(() => edgeKeysOf(graph?.edges ?? []), [graph?.edges])
  const features = useMemo(() => graph?.features ?? [], [graph?.features])
  const names = useMemo(
    () => new Map(features.map((feature) => [feature.id, feature.name])),
    [features],
  )
  const nameOf = (featureId: number) =>
    names.get(featureId) ?? `Feature ${featureId}`

  const isEditing = session !== null
  const base = session?.snapshot ?? live
  const draft = session?.draft ?? live

  const changes = useMemo(() => diffDraft(base, draft), [base, draft])
  const count = pendingCount(changes)
  const impact = useMemo(
    () => diffStatuses(features, base, draft),
    [features, base, draft],
  )
  const states = useMemo(
    () => (isEditing ? draftFeatureStates(features, draft) : features),
    [isEditing, features, draft],
  )
  const edges = useMemo(
    () => (isEditing ? editingEdges(base, draft, nameOf) : graph?.edges ?? []),
    // nameOf only reads names.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isEditing, base, draft, names, graph?.edges],
  )

  // Each change is one undo step; a change that changes nothing isn't.
  const updateDraft = (change: (next: Set<EdgeKey>) => void) => {
    setFailure(null)
    setSession((current) => {
      if (!current) return current
      const next = new Set(current.draft)
      change(next)
      if (sameEdges(next, current.draft)) return current
      return {
        ...current,
        draft: next,
        future: [],
        past: [...current.past, current.draft].slice(-HISTORY_LIMIT),
      }
    })
  }

  return {
    // Adds `featureId requires prerequisiteId` to the draft, if allowed.
    addEdge: (featureId: number, prerequisiteId: number) => {
      const check = checkConnect(draft, featureId, prerequisiteId, nameOf)
      if (check.ok) {
        updateDraft((next) => next.add(edgeKey(featureId, prerequisiteId)))
      }
      return check
    },
    apply: async (): Promise<boolean> => {
      if (!session || !count) return false
      const generation = ++applyGeneration.current
      setFailure(null)
      const latest = await fetchLatest({ environmentId }, false)
      if (generation !== applyGeneration.current) return false
      if (!latest.data) {
        setFailure(refusalOf(latest.error))
        return false
      }
      if (hasDiverged(session.snapshot, edgeKeysOf(latest.data.edges))) {
        setFailure({ kind: 'conflict' })
        return false
      }
      const result = await applyChanges({
        add: toChangeItems(changes.additions),
        environmentId,
        remove: toChangeItems(changes.removals),
      })
      if (generation !== applyGeneration.current) return false
      if ('error' in result) {
        setFailure(refusalOf(result.error))
        return false
      }
      setSession(null)
      return true
    },
    canConnect: (featureId: number, prerequisiteId: number) =>
      checkConnect(draft, featureId, prerequisiteId, nameOf),
    canReconnect: (key: EdgeKey, prerequisiteId: number) =>
      checkReconnect(draft, key, prerequisiteId, nameOf),
    canRedo: !!session?.future.length,
    canUndo: !!session?.past.length,
    changes,
    count,
    discard: () => {
      setFailure(null)
      setSession(null)
    },
    edgeStatus: (key: EdgeKey) => edgeChangeStatus(base, draft, key),
    edges,
    failure,
    impact,
    isApplying,
    isEditing,
    nameOf,
    // Replays the draft's changes onto the latest live graph, so the user
    // can review them against what others changed in the meantime.
    reload: async () => {
      const latest = await fetchLatest({ environmentId }, false)
      if (!latest.data) {
        setFailure(refusalOf(latest.error))
        return
      }
      const fresh = edgeKeysOf(latest.data.edges)
      const rebased = new Set(fresh)
      changes.removals.forEach((edge) =>
        rebased.delete(edgeKey(edge.featureId, edge.prerequisiteId)),
      )
      changes.additions.forEach((edge) =>
        rebased.add(edgeKey(edge.featureId, edge.prerequisiteId)),
      )
      setFailure(null)
      setSession(startSession(fresh, rebased))
    },
    // Points an edge's dependent at another prerequisite, in one undo step.
    reconnect: (key: EdgeKey, prerequisiteId: number) => {
      const check = checkReconnect(draft, key, prerequisiteId, nameOf)
      if (check.ok) {
        updateDraft((next) => {
          next.delete(key)
          next.add(reconnectedKey(key, prerequisiteId))
        })
      }
      return check
    },
    redo: () =>
      setSession((current) => {
        if (!current?.future.length) return current
        const next = current.future[current.future.length - 1]
        return {
          ...current,
          draft: next,
          future: current.future.slice(0, -1),
          past: [...current.past, current.draft],
        }
      }),
    removeEdge: (key: EdgeKey) => updateDraft((next) => next.delete(key)),
    restoreEdge: (key: EdgeKey) => updateDraft((next) => next.add(key)),
    start: () => {
      setFailure(null)
      setSession(startSession(live))
    },
    states,
    undo: () =>
      setSession((current) => {
        if (!current?.past.length) return current
        const previous = current.past[current.past.length - 1]
        return {
          ...current,
          draft: previous,
          future: [...current.future, current.draft],
          past: current.past.slice(0, -1),
        }
      }),
  }
}

export type DependencyDraft = ReturnType<typeof useDependencyDraft>
