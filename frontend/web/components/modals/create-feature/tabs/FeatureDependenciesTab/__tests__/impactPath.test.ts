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

  it('returns the prerequisite name when the path is empty', () => {
    expect(formatImpactPath('payments', [])).toBe('payments')
  })

  it('orders a multi-hop chain from prerequisite to dependent', () => {
    const segment = {
      id: 1,
      name: 'sys',
      rules: [],
      condition_json_path: '$[0]',
      is_system: true,
    }
    const path: DependencyEdge[] = [
      {
        feature: { id: 2, name: 'checkout' },
        prerequisite: { id: 1, name: 'payments' },
        segment,
      },
      {
        feature: { id: 1, name: 'payments' },
        prerequisite: { id: 9, name: 'auth' },
        segment: { ...segment, id: 2 },
      },
    ]
    expect(formatImpactPath('auth', path)).toBe('auth → payments → checkout')
  })
})