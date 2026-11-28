import { DependencyEdge } from 'common/types/responses'

export function filterDependencyEdges(
  edges: DependencyEdge[],
  filter: string,
): DependencyEdge[] {
  const q = filter.trim().toLowerCase()
  if (!q) {
    return edges
  }
  return edges.filter(
    (edge) =>
      edge.feature.name.toLowerCase().includes(q) ||
      edge.prerequisite.name.toLowerCase().includes(q),
  )
}

export function dependencyExplorerEmptyMessage(
  edgeCount: number,
  filteredCount: number,
): string {
  if (edgeCount === 0) {
    return 'No feature prerequisites are configured in this environment.'
  }
  if (filteredCount === 0) {
    return 'No relationships match your search or filters.'
  }
  return ''
}