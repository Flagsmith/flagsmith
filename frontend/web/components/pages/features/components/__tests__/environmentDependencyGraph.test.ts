import { dependencyExplorerEmptyMessage } from '../environmentDependencyGraph'

describe('environmentDependencyGraph', () => {
  it('chooses empty-state copy for graph vs filter', () => {
    expect(dependencyExplorerEmptyMessage(0, 0)).toMatch(
      /No feature prerequisites/,
    )
    expect(dependencyExplorerEmptyMessage(3, 0)).toMatch(
      /No relationships match your search or filters/,
    )
    expect(dependencyExplorerEmptyMessage(3, 2)).toBe('')
  })
})