import flagsmith from '@flagsmith/flagsmith'
import {
  ABOUT_ANSWERED_STORAGE_KEY,
  clearOnboardingEntry,
  decideOnboardingEntry,
  getStoredOnboardingTargetingKey,
  getStoredOnboardingVariant,
  isOnboardingPreviewRequest,
  persistOnboardingEntry,
  shouldDecideOnboardingEntry,
  startOnboardingPreview,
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
      variant: 'new_flow',
    })

    // When
    const decision = await decideOnboardingEntry(42, 'jane@example.com')

    // Then
    // A decision losing the caller's timeout race must leave no trace.
    expect(decision).toEqual({
      targetingKey: 'onboarding.42',
      variant: 'new_flow',
    })
    expect(getStoredOnboardingVariant()).toBeNull()
    expect(getStoredOnboardingTargetingKey()).toBeNull()
  })

  it.each`
    flag                                                      | expected
    ${{ enabled: false, value: null }}                        | ${'control'}
    ${{ enabled: true, value: null, variant: 'control' }}     | ${'control'}
    ${{ enabled: true, value: null, variant: 'new_flow' }}    | ${'new_flow'}
    ${{ enabled: true, value: null, variant: 'single_page' }} | ${'control'}
    ${undefined}                                              | ${'control'}
  `('maps $flag to $expected', async ({ expected, flag }) => {
    mockFlagsmith.getExperimentFlag.mockReturnValue(flag)
    const decision = await decideOnboardingEntry(42)
    expect(decision.variant).toBe(expected)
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
})

describe('persistOnboardingEntry', () => {
  beforeEach(() => {
    storage.clear()
  })

  it('stores an accepted decision', () => {
    // When
    const variant = persistOnboardingEntry({
      targetingKey: 'anon-123',
      variant: 'new_flow',
    })

    // Then
    expect(variant).toBe('new_flow')
    expect(getStoredOnboardingVariant()).toBe('new_flow')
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
    persistOnboardingEntry({ targetingKey: 'anon-1', variant: 'new_flow' })

    // When
    clearOnboardingEntry()

    // Then
    expect(getStoredOnboardingVariant()).toBeNull()
    expect(getStoredOnboardingTargetingKey()).toBeNull()
  })

  it('forgets that the questions were answered', () => {
    storage.set(ABOUT_ANSWERED_STORAGE_KEY, 'true')
    clearOnboardingEntry()
    expect(storage.has(ABOUT_ANSWERED_STORAGE_KEY)).toBe(false)
  })
})

describe('experiment 134 browsers', () => {
  beforeEach(() => storage.clear())

  it('treats a stored single_page arm as no decision', () => {
    storage.set('onboarding_variant', 'single_page')
    expect(getStoredOnboardingVariant()).toBeNull()
  })
})

describe('isOnboardingPreviewRequest', () => {
  it.each`
    search                   | env             | expected
    ${'?preview=onboarding'} | ${'staging'}    | ${true}
    ${'?preview=onboarding'} | ${'dev'}        | ${true}
    ${'?preview=onboarding'} | ${'prod'}       | ${false}
    ${'?preview=onboarding'} | ${'selfhosted'} | ${false}
    ${'?preview=other'}      | ${'staging'}    | ${false}
    ${''}                    | ${'staging'}    | ${false}
  `('$search on $env: $expected', ({ env, expected, search }) => {
    expect(isOnboardingPreviewRequest(search, env)).toBe(expected)
  })
})

describe('startOnboardingPreview', () => {
  beforeEach(() => storage.clear())

  it('puts the browser in the new flow', () => {
    startOnboardingPreview()
    expect(getStoredOnboardingVariant()).toBe('new_flow')
  })
  it('asks the questions again', () => {
    storage.set(ABOUT_ANSWERED_STORAGE_KEY, 'true')
    startOnboardingPreview()
    expect(storage.has(ABOUT_ANSWERED_STORAGE_KEY)).toBe(false)
  })
})
