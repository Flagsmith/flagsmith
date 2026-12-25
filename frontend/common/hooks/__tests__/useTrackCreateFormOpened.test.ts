import API from 'project/api'
import { useTrackCreateFormOpened } from 'common/hooks/useTrackCreateFormOpened'

// The hook only calls an effect, so with that run inline it works as a function
jest.mock('react', () => ({ useEffect: (effect: () => void) => effect() }))
jest.mock('project/api', () => ({
  __esModule: true,
  default: { trackEvent: jest.fn() },
}))
jest.mock('common/constants', () => ({
  __esModule: true,
  default: {
    events: {
      CREATE_FORM_OPENED: (resource: string) => ({
        category: 'Setup',
        event: 'Create form opened',
        extra: { resource },
      }),
    },
  },
}))

describe('useTrackCreateFormOpened', () => {
  it('records which resource the user started to create', () => {
    // Given / When
    useTrackCreateFormOpened('feature')

    // Then
    expect(API.trackEvent).toHaveBeenCalledTimes(1)
    expect(API.trackEvent).toHaveBeenCalledWith({
      category: 'Setup',
      event: 'Create form opened',
      extra: { resource: 'feature' },
    })
  })

  it('records nothing when an existing resource is edited', () => {
    // Given
    const isCreate = false

    // When
    useTrackCreateFormOpened('feature', isCreate)

    // Then
    expect(API.trackEvent).not.toHaveBeenCalled()
  })
})
