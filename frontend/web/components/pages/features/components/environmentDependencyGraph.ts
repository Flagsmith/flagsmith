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