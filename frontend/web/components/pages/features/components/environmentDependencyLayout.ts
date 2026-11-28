import { DependencyEdge, DependencyEdgeSegment } from 'common/types/responses'
import { FeatureEnvironmentDependencyState } from 'common/types/responses'

export type GraphNode = {
  key: string
  id: number
  column: 'dependent' | 'prerequisite'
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
}

const PADDING_X = 48
const PADDING_Y = 48
const NODE_WIDTH = 200
const NODE_HEIGHT = 56
const COLUMN_GAP = 300
const ROW_GAP = 72
const MIN_CANVAS_WIDTH = 920

const columnX = (column: 'dependent' | 'prerequisite') =>
  PADDING_X + (column === 'dependent' ? 0 : COLUMN_GAP)

export function buildDependencyGraphLayout(
  edges: DependencyEdge[],
  stateById?: Map<number, FeatureEnvironmentDependencyState>,
): DependencyGraphLayout {
  if (!edges.length) {
    return { width: MIN_CANVAS_WIDTH, height: 160, nodes: [], links: [] }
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

  const placeColumn = (
    ids: number[],
    column: 'dependent' | 'prerequisite',
  ): GraphNode[] =>
    sortByName(ids).map((id, index) => ({
      key: `${column === 'dependent' ? 'L' : 'R'}-${id}`,
      id,
      column,
      name: nameById.get(id) ?? String(id),
      x: columnX(column),
      y: PADDING_Y + index * ROW_GAP,
    }))

  const nodes = [
    ...placeColumn(dependentIds, 'dependent'),
    ...placeColumn(prerequisiteIds, 'prerequisite'),
  ]

  const links: GraphLink[] = edges.map((edge) => ({
    fromKey: `L-${edge.feature.id}`,
    toKey: `R-${edge.prerequisite.id}`,
    fromId: edge.feature.id,
    toId: edge.prerequisite.id,
  }))

  const leftCount = dependentIds.length
  const rightCount = prerequisiteIds.length
  const maxRows = Math.max(leftCount, rightCount, 1)
  const height = PADDING_Y * 2 + (maxRows - 1) * ROW_GAP + NODE_HEIGHT + 24
  const width = Math.max(
    MIN_CANVAS_WIDTH,
    PADDING_X * 2 + COLUMN_GAP + NODE_WIDTH + 80,
  )

  return { width, height: Math.max(height, 200), nodes, links }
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

export const graphNodeDimensions = {
  width: NODE_WIDTH,
  height: NODE_HEIGHT,
}