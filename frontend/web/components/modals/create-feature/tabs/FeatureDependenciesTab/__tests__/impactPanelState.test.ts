import { DependencyImpactPath } from 'common/types/responses'
import {
  dependentIdsToHighlight,
  exploreDisableButtonLabel,
} from '../impactPanelState'

const rows: DependencyImpactPath[] = [
  {
    dependent: { id: 2, name: 'checkout' },
    path: [],
  },
  {
    dependent: { id: 3, name: 'express' },
    path: [],
  },
]

describe('impactPanelState', () => {
  it('returns no highlights until explore mode is on', () => {
    expect(dependentIdsToHighlight(rows, false).size).toBe(0)
  })

  it('highlights every downstream dependent when exploring disable', () => {
    const ids = dependentIdsToHighlight(rows, true)
    expect(ids.has(2)).toBe(true)
    expect(ids.has(3)).toBe(true)
  })

  it('labels the explore toggle from feature name', () => {
    expect(exploreDisableButtonLabel('payments', false)).toBe(
      'Explore if payments were disabled',
    )
    expect(exploreDisableButtonLabel('payments', true)).toBe('Hide disable impact')
  })
})