import { useContext } from 'react'
import API from 'project/api'
import { useTrackFeatureUsageViewed } from 'components/hooks/useTrackFeatureUsageViewed'

jest.mock('react', () => ({
  createContext: jest.fn(),
  useContext: jest.fn(),
  useEffect: (effect: () => void) => effect(),
}))
jest.mock('project/api', () => ({
  __esModule: true,
  default: { trackEvent: jest.fn() },
}))
jest.mock('common/constants', () => ({
  __esModule: true,
  default: {
    events: {
      VIEW_FEATURE_USAGE: (feature_id: number, environment_id: number) => ({
        category: 'Features',
        event: 'Feature usage viewed',
        extra: { environment_id, feature_id },
      }),
    },
  },
}))

describe('useTrackFeatureUsageViewed', () => {
  it('records which flag had its usage checked', () => {
    // Given
    jest.mocked(useContext).mockReturnValue(true)

    // When
    useTrackFeatureUsageViewed(1, 2)

    // Then
    expect(API.trackEvent).toHaveBeenCalledTimes(1)
    expect(API.trackEvent).toHaveBeenCalledWith({
      category: 'Features',
      event: 'Feature usage viewed',
      extra: { environment_id: 2, feature_id: 1 },
    })
  })

  it('records nothing when a flag is open on another tab', () => {
    // Given
    jest.mocked(useContext).mockReturnValue(false)

    // When
    useTrackFeatureUsageViewed(1, 2)

    // Then
    expect(API.trackEvent).not.toHaveBeenCalled()
  })
})
