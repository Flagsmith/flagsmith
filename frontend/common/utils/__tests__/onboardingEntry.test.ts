import flagsmith from '@flagsmith/flagsmith'
import {
  clearOnboardingEntry,
  decideOnboardingEntry,
  getStoredOnboardingTargetingKey,
  getStoredOnboardingVariant,
  isInvitedUser,
  persistOnboardingEntry,
  resolveOnboardingVariant,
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
    // Bucketing hashes the identifier, so the same user always lands in the
    // same variant, on any device.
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

describe('resolveOnboardingVariant', () => {
  beforeEach(() => {
    storage.clear()
  })

  it.each`
    stored           | decision                                          | expected
    ${'single_page'} | ${{ targetingKey: 'anon-1', variant: 'control' }} | ${'single_page'}
    ${'single_page'} | ${null}                                           | ${'single_page'}
    ${null}          | ${null}                                           | ${'control'}
  `(
    'stored $stored with decision $decision routes as $expected',
    ({ decision, expected, stored }) => {
      expect(resolveOnboardingVariant(stored, decision)).toBe(expected)
    },
  )

  it('keeps the stored variant instead of persisting a new decision', () => {
    // Given
    storage.set('onboarding_variant', 'single_page')

    // When
    resolveOnboardingVariant('single_page', {
      targetingKey: 'anon-2',
      variant: 'control',
    })

    // Then
    expect(getStoredOnboardingVariant()).toBe('single_page')
    expect(getStoredOnboardingTargetingKey()).toBeNull()
  })

  it('persists a new decision when nothing is stored', () => {
    // When
    resolveOnboardingVariant(null, {
      targetingKey: 'anon-3',
      variant: 'single_page',
    })

    // Then
    expect(getStoredOnboardingVariant()).toBe('single_page')
    expect(getStoredOnboardingTargetingKey()).toBe('anon-3')
  })
})

describe('isInvitedUser', () => {
  it.each`
    user                                | expected
    ${undefined}                        | ${false}
    ${{}}                               | ${false}
    ${{ sign_up_type: null }}           | ${false}
    ${{ sign_up_type: '' }}             | ${false}
    ${{ sign_up_type: 'NO_INVITE' }}    | ${false}
    ${{ sign_up_type: 'INVITE_EMAIL' }} | ${true}
    ${{ sign_up_type: 'INVITE_LINK' }}  | ${true}
  `('$user is invited: $expected', ({ expected, user }) => {
    expect(isInvitedUser(user)).toBe(expected)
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
