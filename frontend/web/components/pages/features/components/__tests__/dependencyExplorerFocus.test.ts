import {
  directRelationshipEdges,
  relationshipFocusNodeIds,
  relationshipFocusSummary,
} from '../dependencyExplorerFocus'
import type { LayoutEdge } from '../environmentDependencyLayout'

const edges: LayoutEdge[] = [
  {
    feature: { id: 1, name: 'loyalty_rewards' },
    prerequisite: { id: 9, name: 'customer_engagement_platform' },
  },
  {
    feature: { id: 2, name: 'premium_support' },
    prerequisite: { id: 9, name: 'customer_engagement_platform' },
  },
  {
    feature: { id: 3, name: 'personalized_dashboard' },
    prerequisite: { id: 8, name: 'customer_accounts' },
  },
  {
    feature: { id: 4, name: 'other' },
    prerequisite: { id: 10, name: 'payment_v2' },
  },
]

describe('dependencyExplorerFocus', () => {
  it('collects direct edges for a prerequisite hub', () => {
    const focus = directRelationshipEdges(9, edges)
    expect(focus).toHaveLength(2)
    expect(relationshipFocusSummary(9, edges)).toMatchObject({
      centerFeatureId: 9,
      dependentCount: 2,
      prerequisiteCount: 0,
      relationshipCount: 2,
    })
    expect(relationshipFocusNodeIds(9, focus)).toEqual(new Set([9, 1, 2]))
  })

  it('collects prerequisite edge for a dependent leaf', () => {
    const focus = directRelationshipEdges(3, edges)
    expect(focus).toHaveLength(1)
    expect(relationshipFocusSummary(3, edges)).toMatchObject({
      dependentCount: 0,
      prerequisiteCount: 1,
      relationshipCount: 1,
    })
    expect(relationshipFocusNodeIds(3, focus)).toEqual(new Set([3, 8]))
  })

  it('honours edge visibility predicates', () => {
    const isEdgeVisible = (edge: LayoutEdge) => edge.feature.id !== 2
    expect(directRelationshipEdges(9, edges, isEdgeVisible)).toHaveLength(1)
  })
})