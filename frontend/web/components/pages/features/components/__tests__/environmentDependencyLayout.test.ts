import { DependencyEdge } from 'common/types/responses'
import {
  buildDependencyGraphLayout,
  nodeKey,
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
      const from = layout.nodes.find((n) => n.key === link.fromKey)
      const to = layout.nodes.find((n) => n.key === link.toKey)
      expect(from).toBeDefined()
      expect(to).toBeDefined()
      expect(from!.column).toBe('dependent')
      expect(to!.column).toBe('prerequisite')
      expect(from!.x).toBeLessThan(to!.x)
    })
    const payment = layout.nodes.find((n) => n.name === 'payment_v2')
    expect(payment?.x).toBeGreaterThan(
      layout.nodes.find((n) => n.name === 'legacy_checkout')!.x,
    )
  })

  it('keeps features that share a prerequisite next to each other', () => {
    const layout = buildDependencyGraphLayout(starEdges)
    const left = layout.nodes
      .filter((node) => node.column === 'dependent')
      .sort((a, b) => a.y - b.y)
      .map((node) => node.name)
    const paymentKids = ['discount_engine', 'legacy_checkout']
      .map((name) => left.indexOf(name))
      .sort((a, b) => a - b)
    expect(paymentKids[1] - paymentKids[0]).toBe(1)
  })

  it('routes each link through column keys when a feature is both dependent and prerequisite', () => {
    const chain: DependencyEdge[] = [
      {
        feature: { id: 2, name: 'feature_b' },
        prerequisite: { id: 1, name: 'feature_a' },
        segment: {
          id: 1,
          name: 'a — b',
          rules: [],
          condition_json_path: '$[0]',
          is_system: true,
        },
      },
      {
        feature: { id: 3, name: 'feature_c' },
        prerequisite: { id: 2, name: 'feature_b' },
        segment: {
          id: 2,
          name: 'b — c',
          rules: [],
          condition_json_path: '$[0]',
          is_system: true,
        },
      },
    ]
    const layout = buildDependencyGraphLayout(chain)
    const middleDependent = layout.nodes.find(
      (n) => n.key === nodeKey('dependent', 2),
    )
    const middlePrerequisite = layout.nodes.find(
      (n) => n.key === nodeKey('prerequisite', 2),
    )
    expect(middleDependent).toBeDefined()
    expect(middlePrerequisite).toBeDefined()
    layout.links.forEach((link) => {
      expect(layout.nodes.find((n) => n.key === link.fromKey)?.column).toBe(
        'dependent',
      )
      expect(layout.nodes.find((n) => n.key === link.toKey)?.column).toBe(
        'prerequisite',
      )
    })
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

const edges = [
  {
    feature: { id: 1, name: 'express_checkout' },
    prerequisite: { id: 2, name: 'payment_v2' },
  },
]

describe('buildDependencyGraphLayout', () => {
  it('places features without relationships in a band below the columns', () => {
    const layout = buildDependencyGraphLayout(edges, undefined, [3, 4])

    const loose = layout.nodes.filter((node) => node.column === 'unconnected')
    expect(loose.map((node) => node.key)).toEqual([
      nodeKey('unconnected', 3),
      nodeKey('unconnected', 4),
    ])
    const lowestColumnNode = Math.max(
      ...layout.nodes
        .filter((node) => node.column !== 'unconnected')
        .map((node) => node.y),
    )
    expect(layout.unconnectedLabelY).toBeGreaterThan(lowestColumnNode)
    expect(loose.every((node) => node.y > (layout.unconnectedLabelY ?? 0))).toBe(
      true,
    )
  })

  it('ignores extra features that already have relationships', () => {
    const layout = buildDependencyGraphLayout(edges, undefined, [1, 2])

    expect(layout.nodes.map((node) => node.key)).toEqual(['L-1', 'R-2'])
    expect(layout.unconnectedLabelY).toBeNull()
  })

  it('lays out extra features alone, without relationships', () => {
    const layout = buildDependencyGraphLayout([], undefined, [7])

    expect(layout.nodes).toHaveLength(1)
    expect(layout.links).toEqual([])
    expect(layout.height).toBeGreaterThan(layout.nodes[0].y)
  })
})
