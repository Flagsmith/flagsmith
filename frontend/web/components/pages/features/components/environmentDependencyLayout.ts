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
  leftLabelX: number
  rightLabelX: number
}

export const graphNodeDimensions = {
  width: 220,
  height: 58,
}

const PADDING_X = 24
const HEADER_Y = 22
const COLUMN_GAP = 168
const ROW_GAP = 76
const NODE_TOP = 44

const columnX = (column: 'dependent' | 'prerequisite') =>
  PADDING_X +
  (column === 'dependent' ? 0 : graphNodeDimensions.width + COLUMN_GAP)

export function buildDependencyGraphLayout(
  edges: DependencyEdge[],
  stateById?: Map<number, FeatureEnvironmentDependencyState>,
): DependencyGraphLayout {
  const emptyWidth =
    PADDING_X * 2 + graphNodeDimensions.width * 2 + COLUMN_GAP
  if (!edges.length) {
    return {
      width: emptyWidth,
      height: 120,
      nodes: [],
      links: [],
      leftLabelX: columnX('dependent'),
      rightLabelX: columnX('prerequisite'),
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
      y: NODE_TOP + index * ROW_GAP,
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

  const maxRows = Math.max(dependentIds.length, prerequisiteIds.length, 1)
  const height =
    NODE_TOP + (maxRows - 1) * ROW_GAP + graphNodeDimensions.height + 16
  const width = PADDING_X * 2 + graphNodeDimensions.width * 2 + COLUMN_GAP

  return {
    width,
    height,
    nodes,
    links,
    leftLabelX: columnX('dependent'),
    rightLabelX: columnX('prerequisite'),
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