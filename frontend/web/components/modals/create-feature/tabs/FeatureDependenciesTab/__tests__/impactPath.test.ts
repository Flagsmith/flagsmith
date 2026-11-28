import { DependencyEdge } from 'common/types/responses'
import { formatImpactPath } from '../impactPath'

describe('formatImpactPath', () => {
  it('labels a single-hop path', () => {
    const path: DependencyEdge[] = [
      {
        feature: { id: 2, name: 'checkout' },
        prerequisite: { id: 1, name: 'payments' },
        segment: {
          id: 1,
          name: 'sys',
          rules: [],
          condition_json_path: '$[0]',
          is_system: true,
        },
      },
    ]
    expect(formatImpactPath('payments', path)).toBe('payments → checkout')
  })
})