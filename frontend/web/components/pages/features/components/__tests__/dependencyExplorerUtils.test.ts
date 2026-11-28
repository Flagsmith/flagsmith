import {
  buildExplorerTableRows,
  filterDependencyEdgesAdvanced,
  featureStateMap,
  statusLabel,
} from '../dependencyExplorerUtils'
import { EnvironmentDependencyGraph } from 'common/types/responses'

const graph: EnvironmentDependencyGraph = {
  edges: [
    {
      feature: { id: 3, name: 'express_checkout' },
      prerequisite: { id: 10, name: 'payment_v2' },
      segment: {
        id: 1,
        name: 'sys',
        rules: [],
        condition_json_path: '$[0]',
        is_system: true,
      },
    },
    {
      feature: { id: 3, name: 'express_checkout' },
      prerequisite: { id: 11, name: 'new_checkout' },
      segment: {
        id: 2,
        name: 'sys2',
        rules: [],
        condition_json_path: '$[0]',
        is_system: true,
      },
    },
  ],
  limitations: [],
  features: [
    {
      id: 3,
      name: 'express_checkout',
      configured_enabled: true,
      effective_status: 'blocked',
      prerequisite_count: 2,
      dependent_count: 0,
    },
    {
      id: 10,
      name: 'payment_v2',
      configured_enabled: true,
      effective_status: 'enabled',
      prerequisite_count: 0,
      dependent_count: 1,
    },
    {
      id: 11,
      name: 'new_checkout',
      configured_enabled: false,
      effective_status: 'disabled',
      prerequisite_count: 0,
      dependent_count: 1,
    },
  ],
  summary: {
    total_features: 12,
    connected_features: 3,
    relationship_count: 2,
    blocked_features: 1,
    prerequisite_features: 2,
    hub_feature_id: 10,
    hub_feature_name: 'payment_v2',
    hub_dependent_count: 1,
  },
}

describe('dependencyExplorerUtils', () => {
  it('labels effective states for humans', () => {
    expect(statusLabel('blocked')).toBe('Blocked')
    expect(statusLabel('disabled')).toBe('Disabled')
  })

  it('keeps prerequisite context when searching a dependent', () => {
    const states = featureStateMap(graph.features)
    const filtered = filterDependencyEdgesAdvanced(
      graph.edges,
      'all',
      graph,
      'express',
      states,
    )
    expect(filtered).toHaveLength(2)
    const prereqIds = new Set(filtered.map((e) => e.prerequisite.id))
    expect(prereqIds.has(10)).toBe(true)
    expect(prereqIds.has(11)).toBe(true)
  })

  it('groups table rows by feature with combined prerequisites', () => {
    const states = featureStateMap(graph.features)
    const rows = buildExplorerTableRows(graph.edges, states)
    const express = rows.find((r: { name: string }) => r.name === 'express_checkout')
    expect(express.prerequisiteNames).toEqual(
      expect.arrayContaining(['payment_v2', 'new_checkout']),
    )
    expect(express.totalPrereqs).toBe(2)
    expect(express.effective).toBe('blocked')
  })

  it('filters blocked features only', () => {
    const states = featureStateMap(graph.features)
    const filtered = filterDependencyEdgesAdvanced(
      graph.edges,
      'blocked',
      graph,
      '',
      states,
    )
    expect(filtered.length).toBeGreaterThan(0)
    expect(
      filtered.every((e) => states.get(e.feature.id)?.effective_status === 'blocked'),
    ).toBe(true)
  })
})