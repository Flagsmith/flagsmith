import type { LayoutEdge } from './environmentDependencyLayout'

export type RelationshipFocusSummary = {
  centerFeatureId: number
  prerequisiteCount: number
  dependentCount: number
  relationshipCount: number
}

/** Direct prerequisite and dependent edges for one feature (one graph hop). */
export function directRelationshipEdges(
  centerFeatureId: number,
  edges: LayoutEdge[],
  isEdgeVisible: (edge: LayoutEdge) => boolean = () => true,
): LayoutEdge[] {
  return edges.filter((edge) => {
    if (!isEdgeVisible(edge)) return false
    return (
      edge.feature.id === centerFeatureId ||
      edge.prerequisite.id === centerFeatureId
    )
  })
}

export function relationshipFocusSummary(
  centerFeatureId: number,
  edges: LayoutEdge[],
  isEdgeVisible: (edge: LayoutEdge) => boolean = () => true,
): RelationshipFocusSummary {
  const visible = directRelationshipEdges(centerFeatureId, edges, isEdgeVisible)
  let prerequisiteCount = 0
  let dependentCount = 0
  for (const edge of visible) {
    if (edge.feature.id === centerFeatureId) prerequisiteCount += 1
    if (edge.prerequisite.id === centerFeatureId) dependentCount += 1
  }
  return {
    centerFeatureId,
    dependentCount,
    prerequisiteCount,
    relationshipCount: visible.length,
  }
}

export function relationshipFocusNodeIds(
  centerFeatureId: number,
  focusEdges: LayoutEdge[],
): Set<number> {
  const ids = new Set<number>([centerFeatureId])
  for (const edge of focusEdges) {
    ids.add(edge.feature.id)
    ids.add(edge.prerequisite.id)
  }
  return ids
}