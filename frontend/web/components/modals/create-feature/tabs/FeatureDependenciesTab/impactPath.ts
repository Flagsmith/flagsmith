import { DependencyEdge } from 'common/types/responses'

/** Human-readable chain from selected prerequisite to dependent features. */
export const formatImpactPath = (
  selectedName: string,
  path: DependencyEdge[],
): string => {
  if (!path.length) {
    return selectedName
  }
  const segments = [...path].reverse().map((edge) => edge.prerequisite.name)
  return [...segments, path[0].feature.name].join(' → ')
}