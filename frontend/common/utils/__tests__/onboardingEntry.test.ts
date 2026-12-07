import flagsmith from '@flagsmith/flagsmith'
import {
  clearOnboardingEntry,
  decideOnboardingEntry,
  getStoredOnboardingTargetingKey,
  getStoredOnboardingVariant,
  isNewSignup,
  persistOnboardingEntry,
  resolveOnboardingVariant,
} from 'common/utils/onboardingEntry'

jest.mock('@flagsmith/flagsmith', () => ({
  getContext: jest.fn(),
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
    mockFlagsmith.getContext.mockReturnValue({
      identity: { identifier: 'anon-123' },
    })
  })

  it('returns the decision without persisting anything', async () => {
    // Given
    mockFlagsmith.getExperimentFlag.mockReturnValue({
      enabled: true,
      value: null,
      variant: 'single_page',
    })

    // When
    const decision = await decideOnboardingEntry()

    // Then
    // A decision losing the caller's timeout race must leave no trace.
    expect(decision).toEqual({
      targetingKey: 'anon-123',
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
    const decision = await decideOnboardingEntry()

    // Then
    expect(decision.variant).toBe('control')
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

  it('downgrades a non-control variant without an identifier to control', () => {
    // When
    const variant = persistOnboardingEntry({
      targetingKey: null,
      variant: 'single_page',
    })

    // Then
    expect(variant).toBe('control')
    expect(getStoredOnboardingVariant()).toBe('control')
    expect(getStoredOnboardingTargetingKey()).toBeNull()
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

describe('isNewSignup', () => {
  const now = new Date('2026-12-08T12:00:00Z').getTime()

  it.each`
    user                                                                     | expected
    ${undefined}                                                             | ${false}
    ${{}}                                                                    | ${false}
    ${{ isGettingStarted: true }}                                            | ${true}
    ${{ date_joined: '2024-01-01T00:00:00Z', isGettingStarted: true }}       | ${true}
    ${{ date_joined: '2026-12-08T11:59:00Z' }}                               | ${true}
    ${{ date_joined: '2026-12-08T12:02:00Z' }}                               | ${true}
    ${{ date_joined: '2026-12-08T11:59:00Z', sign_up_type: 'NO_INVITE' }}    | ${true}
    ${{ date_joined: '2026-12-08T11:59:00Z', sign_up_type: null }}           | ${true}
    ${{ date_joined: '2026-12-08T11:59:00Z', sign_up_type: '' }}             | ${true}
    ${{ date_joined: '2026-12-08T11:59:00Z', sign_up_type: 'INVITE_EMAIL' }} | ${false}
    ${{ isGettingStarted: true, sign_up_type: 'INVITE_LINK' }}               | ${false}
    ${{ date_joined: '2026-12-01T12:00:01Z' }}                               | ${true}
    ${{ date_joined: '2026-12-01T12:00:00Z' }}                               | ${false}
    ${{ date_joined: '2024-01-01T00:00:00Z' }}                               | ${false}
  `('$user is a new signup: $expected', ({ expected, user }) => {
    expect(isNewSignup(user, now)).toBe(expected)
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
