import flagsmith from '@flagsmith/flagsmith'
import {
  clearOnboardingEntry,
  decideOnboardingEntry,
  getStoredOnboardingTargetingKey,
  getStoredOnboardingVariant,
  persistOnboardingEntry,
  shouldDecideOnboardingEntry,
} from 'common/utils/onboardingEntry'

jest.mock('@flagsmith/flagsmith', () => ({
  getExperimentFlag: jest.fn(),
  identify: jest.fn(),
}))

const storage = new Map<string, string>()
jest.mock('common/safeLocalStorage', () => ({
  storageGet: (key: string) => storage.get(key) ?? null,
  storageRemove: (key: string) => storage.delete(key),
  storageSet: (key: string, value: string) => storage.set(key, value),
}))

const mockFlagsmith = jest.mocked(flagsmith)

describe('decideOnboardingEntry', () => {
  beforeEach(() => {
    storage.clear()
    jest.resetAllMocks()
    mockFlagsmith.identify.mockResolvedValue(undefined)
  })

  it('returns the decision without persisting anything', async () => {
    // Given
    mockFlagsmith.getExperimentFlag.mockReturnValue({
      enabled: true,
      value: null,
      variant: 'single_page',
    })

    // When
    const decision = await decideOnboardingEntry(42, 'jane@example.com')

    // Then
    // A decision losing the caller's timeout race must leave no trace.
    expect(decision).toEqual({
      targetingKey: 'onboarding.42',
      variant: 'single_page',
    })
    expect(getStoredOnboardingVariant()).toBeNull()
    expect(getStoredOnboardingTargetingKey()).toBeNull()
  })

  it('maps a disabled flag to control', async () => {
    // Given
    mockFlagsmith.getExperimentFlag.mockReturnValue({
      enabled: false,
      value: null,
    })

    // When
    const decision = await decideOnboardingEntry(42)

    // Then
    expect(decision.variant).toBe('control')
  })

  it('reads the flag under the same identifier for the same user', async () => {
    // Given
    mockFlagsmith.getExperimentFlag.mockReturnValue({
      enabled: true,
      value: null,
      variant: 'single_page',
    })

    // When
    await decideOnboardingEntry(42, 'jane@example.com')
    await decideOnboardingEntry(42, 'jane@example.com')

    // Then
    expect(mockFlagsmith.identify.mock.calls).toEqual([
      ['onboarding.42', { email: 'jane@example.com' }, true],
      ['onboarding.42', { email: 'jane@example.com' }, true],
    ])
  })
})

describe('persistOnboardingEntry', () => {
  beforeEach(() => {
    storage.clear()
  })

  it('stores an accepted decision', () => {
    // When
    const variant = persistOnboardingEntry({
      targetingKey: 'anon-123',
      variant: 'single_page',
    })

    // Then
    expect(variant).toBe('single_page')
    expect(getStoredOnboardingVariant()).toBe('single_page')
    expect(getStoredOnboardingTargetingKey()).toBe('anon-123')
  })
})

describe('shouldDecideOnboardingEntry', () => {
  it.each`
    user                                | expected
    ${{}}                               | ${true}
    ${{ sign_up_type: null }}           | ${true}
    ${{ sign_up_type: '' }}             | ${true}
    ${{ sign_up_type: 'NO_INVITE' }}    | ${true}
    ${{ sign_up_type: 'INVITE_EMAIL' }} | ${false}
    ${{ sign_up_type: 'INVITE_LINK' }}  | ${false}
  `('$user decides: $expected', ({ expected, user }) => {
    expect(shouldDecideOnboardingEntry(user)).toBe(expected)
  })
})

describe('clearOnboardingEntry', () => {
  it('removes the stored variant and targeting key', () => {
    // Given
    persistOnboardingEntry({ targetingKey: 'anon-1', variant: 'single_page' })

    // When
    clearOnboardingEntry()

    // Then
    expect(getStoredOnboardingVariant()).toBeNull()
    expect(getStoredOnboardingTargetingKey()).toBeNull()
  })
})
