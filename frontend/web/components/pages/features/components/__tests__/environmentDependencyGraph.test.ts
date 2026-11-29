import { DependencyEdge } from 'common/types/responses'
import {
  dependencyExplorerEmptyMessage,
  filterDependencyEdges,
} from '../environmentDependencyGraph'

const edges: DependencyEdge[] = [
  {
    feature: { id: 1, name: 'checkout' },
    prerequisite: { id: 10, name: 'payments' },
    segment: {
      id: 1,
      name: 'sys',
      rules: [],
      condition_json_path: '$[0]',
      is_system: true,
    },
  },
  {
    feature: { id: 2, name: 'express' },
    prerequisite: { id: 11, name: 'new_checkout' },
    segment: {
      id: 2,
      name: 'sys-2',
      rules: [],
      condition_json_path: '$[0]',
      is_system: true,
    },
  },
]

describe('environmentDependencyGraph', () => {
  it('filters edges by feature or prerequisite name', () => {
    expect(filterDependencyEdges(edges, 'pay')).toHaveLength(1)
    expect(filterDependencyEdges(edges, 'express')).toHaveLength(1)
    expect(filterDependencyEdges(edges, '  ')).toHaveLength(2)
  })

  it('chooses empty-state copy for graph vs filter', () => {
    expect(dependencyExplorerEmptyMessage(0, 0)).toMatch(/No feature prerequisites/)
    expect(dependencyExplorerEmptyMessage(3, 0)).toMatch(
      /No relationships match your search or filters/,
    )
    expect(dependencyExplorerEmptyMessage(3, 2)).toBe('')
  })
})