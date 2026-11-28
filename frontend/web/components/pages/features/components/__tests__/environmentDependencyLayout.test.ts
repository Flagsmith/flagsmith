import { DependencyEdge } from 'common/types/responses'
import {
  buildDependencyGraphLayout,
  segmentExplorerCopy,
} from '../environmentDependencyLayout'

const starEdges: DependencyEdge[] = [
  {
    feature: { id: 1, name: 'legacy_checkout' },
    prerequisite: { id: 10, name: 'payment_v2' },
    segment: {
      id: 1,
      name: 'payment_v2 — legacy_checkout prerequisite',
      rules: [],
      condition_json_path: '$[0]',
      is_system: true,
    },
  },
  {
    feature: { id: 2, name: 'discount_engine' },
    prerequisite: { id: 10, name: 'payment_v2' },
    segment: {
      id: 2,
      name: 'payment_v2 — discount_engine prerequisite',
      rules: [],
      condition_json_path: '$[0]',
      is_system: true,
    },
  },
  {
    feature: { id: 3, name: 'express_checkout' },
    prerequisite: { id: 11, name: 'new_checkout' },
    segment: {
      id: 3,
      name: 'new_checkout — express_checkout prerequisite',
      rules: [],
      condition_json_path: '$[0]',
      is_system: false,
    },
  },
]

describe('environmentDependencyLayout', () => {
  it('places dependents left and prerequisites right; links point dependent → prerequisite', () => {
    const layout = buildDependencyGraphLayout(starEdges)
    expect(layout.nodes).toHaveLength(5)
    expect(layout.links).toHaveLength(3)
    layout.links.forEach((link) => {
      const from = layout.nodes.find((n) => n.id === link.fromId)
      const to = layout.nodes.find((n) => n.id === link.toId)
      expect(from).toBeDefined()
      expect(to).toBeDefined()
      expect(from!.x).toBeLessThan(to!.x)
    })
    const payment = layout.nodes.find((n) => n.name === 'payment_v2')
    expect(payment?.x).toBeGreaterThan(
      layout.nodes.find((n) => n.name === 'legacy_checkout')!.x,
    )
  })

  it('returns empty layout for no edges', () => {
    const layout = buildDependencyGraphLayout([])
    expect(layout.nodes).toHaveLength(0)
    expect(layout.links).toHaveLength(0)
  })

  it('describes system vs custom segments for the table', () => {
    expect(segmentExplorerCopy(starEdges[0].segment).description).toMatch(
      /Managed system segment/,
    )
    expect(segmentExplorerCopy(starEdges[2].segment).description).toMatch(
      /Segment rule/,
    )
    expect(segmentExplorerCopy(starEdges[0].segment).name).toBe(
      starEdges[0].segment.name,
    )
  })
})