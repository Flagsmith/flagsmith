import { DependencyEdge, DependencyEdgeSegment } from 'common/types/responses'

export type GraphNode = {
  id: number
  name: string
  x: number
  y: number
}

export type GraphLink = {
  fromId: number
  toId: number
}

export type DependencyGraphLayout = {
  width: number
  height: number
  nodes: GraphNode[]
  links: GraphLink[]
}

const COLUMN_GAP = 220
const ROW_GAP = 56
const PADDING_X = 40
const PADDING_Y = 36
const NODE_WIDTH = 140

export function buildDependencyGraphLayout(
  edges: DependencyEdge[],
): DependencyGraphLayout {
  if (!edges.length) {
    return { width: 400, height: 120, nodes: [], links: [] }
  }

  const featureMap = new Map<number, string>()
  const prereqMap = new Map<number, string>()
  for (const edge of edges) {
    featureMap.set(edge.feature.id, edge.feature.name)
    prereqMap.set(edge.prerequisite.id, edge.prerequisite.name)
  }

  const prereqIds = new Set(prereqMap.keys())
  const leftIds = [...featureMap.keys()].filter((id) => !prereqIds.has(id))
  const rightIds = [...prereqMap.keys()].sort(
    (a, b) => prereqMap.get(a)!.localeCompare(prereqMap.get(b)!),
  )
  leftIds.sort((a, b) => featureMap.get(a)!.localeCompare(featureMap.get(b)!))

  const placeColumn = (
    ids: number[],
    nameFor: (id: number) => string,
    column: number,
  ): GraphNode[] =>
    ids.map((id, index) => ({
      id,
      name: nameFor(id),
      x: PADDING_X + column * COLUMN_GAP,
      y: PADDING_Y + index * ROW_GAP,
    }))

  const nodes = [
    ...placeColumn(leftIds, (id) => featureMap.get(id)!, 0),
    ...placeColumn(rightIds, (id) => prereqMap.get(id)!, 1),
  ]

  const links: GraphLink[] = edges.map((edge) => ({
    fromId: edge.feature.id,
    toId: edge.prerequisite.id,
  }))

  const maxRows = Math.max(leftIds.length, rightIds.length, 1)
  const height = PADDING_Y * 2 + (maxRows - 1) * ROW_GAP + 28
  const width = PADDING_X * 2 + COLUMN_GAP + NODE_WIDTH

  return { width, height: Math.max(height, 160), nodes, links }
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