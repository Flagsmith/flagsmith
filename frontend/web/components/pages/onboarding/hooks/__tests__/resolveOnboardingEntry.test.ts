import flagsmith from '@flagsmith/flagsmith'
import API from 'project/api'
import { getProfile } from 'common/services/useProfile'
import { resolveOnboardingEntry } from 'components/pages/onboarding/hooks/resolveOnboardingEntry'

jest.mock('@flagsmith/flagsmith', () => ({
  getExperimentFlag: jest.fn(),
  identify: jest.fn(),
}))
jest.mock('project/api', () => ({
  __esModule: true,
  default: {
    flagsmithIdentify: jest.fn(),
    trackEvent: jest.fn(),
    trackTraits: jest.fn(),
  },
}))
jest.mock('common/constants', () => ({
  __esModule: true,
  default: { events: { ONBOARDING_ENTRY_FALLBACK: { event: 'fallback' } } },
}))
jest.mock('common/store', () => ({ getStore: () => ({}) }))
jest.mock('common/services/useProfile', () => ({ getProfile: jest.fn() }))

const storage = new Map<string, string>()
jest.mock('common/safeLocalStorage', () => ({
  storageGet: (key: string) => storage.get(key) ?? null,
  storageRemove: (key: string) => storage.delete(key),
  storageSet: (key: string, value: string) => storage.set(key, value),
}))

const mockFlagsmith = jest.mocked(flagsmith)
const mockApi = jest.mocked(API)
const mockGetProfile = jest.mocked(getProfile)

const profile = (sign_up_type = 'NO_INVITE') => ({
  data: { email: 'jane@flagsmith.com', id: 42, sign_up_type },
})

describe('resolveOnboardingEntry', () => {
  beforeEach(() => {
    storage.clear()
    jest.resetAllMocks()
    mockFlagsmith.identify.mockResolvedValue(undefined)
    mockFlagsmith.getExperimentFlag.mockReturnValue({
      enabled: true,
      value: null,
      variant: 'new_flow',
    })
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('keeps a stored variant without deciding again', async () => {
    // Given
    storage.set('onboarding_flow_variant', 'control')

    // When
    const variant = await resolveOnboardingEntry()

    // Then
    expect(variant).toBe('control')
    expect(mockGetProfile).not.toHaveBeenCalled()
    expect(mockApi.flagsmithIdentify).toHaveBeenCalled()
  })

  it('stores a new decision under the user id', async () => {
    // Given
    mockGetProfile.mockResolvedValue(profile())

    // When
    const variant = await resolveOnboardingEntry()

    // Then
    expect(variant).toBe('new_flow')
    expect(mockFlagsmith.getExperimentFlag).toHaveBeenCalledWith(
      'onboarding_new_flow',
    )
    expect(storage.get('onboarding_flow_variant')).toBe('new_flow')
    expect(storage.get('onboarding_targeting_key')).toBe('onboarding.42')
    expect(mockApi.trackTraits).toHaveBeenCalledWith({
      onboarding_experiment: 'onboarding_new_flow',
      onboarding_variant: 'new_flow',
    })
  })

  it('routes an invited user to control without a decision', async () => {
    // Given
    mockGetProfile.mockResolvedValue(profile('INVITE_EMAIL'))

    // When
    const variant = await resolveOnboardingEntry()

    // Then
    expect(variant).toBe('control')
    expect(storage.size).toBe(0)
    expect(mockApi.trackEvent).not.toHaveBeenCalled()
  })

  it('falls back to control when the profile fails', async () => {
    // Given
    mockGetProfile.mockResolvedValue({ error: 'failed' })

    // When
    const variant = await resolveOnboardingEntry()

    // Then
    expect(variant).toBe('control')
    expect(storage.size).toBe(0)
    expect(mockApi.trackEvent).toHaveBeenCalledWith({
      event: 'fallback',
      extra: { reason: 'error' },
    })
  })

  it('falls back to control when the flags API fails', async () => {
    // Given
    mockGetProfile.mockResolvedValue(profile())
    mockFlagsmith.identify.mockRejectedValue(new Error('down'))

    // When
    const variant = await resolveOnboardingEntry()

    // Then
    expect(variant).toBe('control')
    expect(storage.size).toBe(0)
    expect(mockApi.trackEvent).toHaveBeenCalledWith({
      event: 'fallback',
      extra: { reason: 'error' },
    })
  })

  it('falls back to control when no decision arrives in time', async () => {
    // Given
    jest.useFakeTimers()
    mockGetProfile.mockReturnValue(new Promise(() => {}))

    // When
    const resolving = resolveOnboardingEntry()
    jest.advanceTimersByTime(2000)
    const variant = await resolving

    // Then
    expect(variant).toBe('control')
    expect(mockApi.trackEvent).toHaveBeenCalledWith({
      event: 'fallback',
      extra: { reason: 'timeout' },
    })
  })
})
