import { DependencyEdge, DependencyEdgeSegment } from 'common/types/responses'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'

export type GraphColumn = 'dependent' | 'prerequisite' | 'unconnected'

export type GraphNode = {
  key: string
  id: number
  column: GraphColumn
  name: string
  x: number
  y: number
}

export type GraphLink = {
  fromKey: string
  toKey: string
  fromId: number
  toId: number
}

export type DependencyGraphLayout = {
  width: number
  height: number
  nodes: GraphNode[]
  links: GraphLink[]
  leftLabelX: number
  rightLabelX: number
  // Where the band of features on the canvas without relationships starts.
  unconnectedLabelY: number | null
}

// Only the two ends matter to the layout, so draft edges, which have no
// segment yet, can be laid out alongside live ones.
export type LayoutEdge = Pick<DependencyEdge, 'feature' | 'prerequisite'>

export const graphNodeDimensions = {
  width: 196,
  height: 52,
}

const PADDING_X = 28
const HEADER_Y = 22
const COLUMN_GAP = 200
const ROW_GAP = 68
const NODE_TOP = 44

const columnX = (column: 'dependent' | 'prerequisite') =>
  PADDING_X +
  (column === 'dependent' ? 0 : graphNodeDimensions.width + COLUMN_GAP)

const UNCONNECTED_GAP = 40

export const nodeKey = (column: GraphColumn, id: number) =>
  `${{ dependent: 'L', prerequisite: 'R', unconnected: 'U' }[column]}-${id}`

// `extraIds` are features added to the canvas without relationships; they sit
// in a band below both columns until they gain one.
export function buildDependencyGraphLayout(
  edges: LayoutEdge[],
  stateById?: Map<number, FeatureEnvironmentDependencyState>,
  extraIds: number[] = [],
): DependencyGraphLayout {
  const emptyWidth =
    PADDING_X * 2 + graphNodeDimensions.width * 2 + COLUMN_GAP
  const connected = new Set(
    edges.flatMap((e) => [e.feature.id, e.prerequisite.id]),
  )
  const looseIds = [...new Set(extraIds)].filter((id) => !connected.has(id))
  if (!edges.length && !looseIds.length) {
    return {
      height: 120,
      leftLabelX: columnX('dependent'),
      links: [],
      nodes: [],
      rightLabelX: columnX('prerequisite'),
      unconnectedLabelY: null,
      width: emptyWidth,
    }
  }

  const dependentIds = [...new Set(edges.map((e) => e.feature.id))]
  const prerequisiteIds = [...new Set(edges.map((e) => e.prerequisite.id))]
  const nameById = new Map<number, string>()
  for (const edge of edges) {
    nameById.set(edge.feature.id, edge.feature.name)
    nameById.set(edge.prerequisite.id, edge.prerequisite.name)
  }
  stateById?.forEach((s) => nameById.set(s.id, s.name))

  const sortByName = (ids: number[]) =>
    [...ids].sort((a, b) =>
      (nameById.get(a) ?? '').localeCompare(nameById.get(b) ?? ''),
    )

  const leftNeighbors = new Map<number, number[]>()
  const rightNeighbors = new Map<number, number[]>()
  edges.forEach((edge) => {
    leftNeighbors.set(edge.feature.id, [
      ...(leftNeighbors.get(edge.feature.id) ?? []),
      edge.prerequisite.id,
    ])
    rightNeighbors.set(edge.prerequisite.id, [
      ...(rightNeighbors.get(edge.prerequisite.id) ?? []),
      edge.feature.id,
    ])
  })

  const byBarycenter = (
    ids: number[],
    neighbors: Map<number, number[]>,
    other: number[],
  ) => {
    const indexOf = new Map(other.map((id, index) => [id, index]))
    return [...ids].sort((a, b) => {
      const avg = (id: number) => {
        const linked = neighbors.get(id) ?? []
        if (!linked.length) return other.length / 2
        return (
          linked.reduce((sum, item) => sum + (indexOf.get(item) ?? 0), 0) /
          linked.length
        )
      }
      const delta = avg(a) - avg(b)
      if (Math.abs(delta) > 1e-6) return delta
      return (nameById.get(a) ?? '').localeCompare(nameById.get(b) ?? '')
    })
  }

  let orderedDependents = sortByName(dependentIds)
  let orderedPrerequisites = sortByName(prerequisiteIds)
  for (let pass = 0; pass < 6; pass += 1) {
    orderedDependents = byBarycenter(
      orderedDependents,
      leftNeighbors,
      orderedPrerequisites,
    )
    orderedPrerequisites = byBarycenter(
      orderedPrerequisites,
      rightNeighbors,
      orderedDependents,
    )
  }

  const placeColumn = (
    ids: number[],
    column: 'dependent' | 'prerequisite',
  ): GraphNode[] =>
    ids.map((id, index) => ({
      key: nodeKey(column, id),
      id,
      column,
      name: nameById.get(id) ?? String(id),
      x: columnX(column),
      y: NODE_TOP + index * ROW_GAP,
    }))

  const columnRows = edges.length
    ? Math.max(dependentIds.length, prerequisiteIds.length)
    : 0
  const unconnectedLabelY = looseIds.length
    ? NODE_TOP +
      columnRows * ROW_GAP +
      (columnRows ? UNCONNECTED_GAP - ROW_GAP + graphNodeDimensions.height : 0)
    : null
  const looseNodes: GraphNode[] = sortByName(looseIds).map((id, index) => ({
    column: 'unconnected',
    id,
    key: nodeKey('unconnected', id),
    name: nameById.get(id) ?? String(id),
    x: columnX(index % 2 ? 'prerequisite' : 'dependent'),
    y: (unconnectedLabelY ?? 0) + 18 + Math.floor(index / 2) * ROW_GAP,
  }))

  const nodes = [
    ...placeColumn(orderedDependents, 'dependent'),
    ...placeColumn(orderedPrerequisites, 'prerequisite'),
    ...looseNodes,
  ]

  const seenPairs = new Set<string>()
  const links: GraphLink[] = []
  for (const edge of edges) {
    const pairKey = `${edge.feature.id}:${edge.prerequisite.id}`
    if (seenPairs.has(pairKey)) continue
    seenPairs.add(pairKey)
    links.push({
      fromKey: nodeKey('dependent', edge.feature.id),
      toKey: nodeKey('prerequisite', edge.prerequisite.id),
      fromId: edge.feature.id,
      toId: edge.prerequisite.id,
    })
  }

  const lowest = Math.max(...nodes.map((node) => node.y))
  const height = lowest + graphNodeDimensions.height + 16
  const width = PADDING_X * 2 + graphNodeDimensions.width * 2 + COLUMN_GAP

  return {
    width,
    height,
    nodes,
    links,
    leftLabelX: columnX('dependent'),
    rightLabelX: columnX('prerequisite'),
    unconnectedLabelY,
  }
}

export function segmentExplorerCopy(segment: DependencyEdgeSegment): {
  name: string
  description: string
} {
  if (segment.is_system) {
    return {
      name: segment.name,
      description:
        'Managed system segment that stores this prerequisite rule for the environment.',
    }
  }
  return {
    name: segment.name,
    description:
      'Segment rule that gates the dependent flag when the prerequisite is off.',
  }
}

export { HEADER_Y }