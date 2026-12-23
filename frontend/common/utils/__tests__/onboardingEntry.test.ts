import flagsmith from '@flagsmith/flagsmith'
import {
  clearOnboardingEntry,
  decideOnboardingEntry,
  getStoredOnboardingTargetingKey,
  getStoredOnboardingVariant,
  hasLeftOnboarding,
  getOnboardingPreview,
  isOnboardingPreviewRequest,
  markOnboardingLeft,
  markOnboardingLeftOnAppPage,
  setOnboardingPreviewEnvironment,
  startOnboardingPreview,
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

describe('markOnboardingLeftOnAppPage', () => {
  beforeEach(() => storage.clear())

  it.each`
    pathname                                 | left
    ${'/project/1/environment/abc/features'} | ${true}
    ${'/getting-started'}                    | ${false}
    ${'/organisation/1/projects'}            | ${true}
    ${'/organisations'}                      | ${false}
    ${'/create'}                             | ${false}
  `('$pathname marks left: $left', ({ left, pathname }) => {
    markOnboardingLeftOnAppPage(pathname)
    expect(hasLeftOnboarding()).toBe(left)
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

describe('onboarding preview', () => {
  beforeEach(() => storage.clear())

  it('starts onboarding over in the single page arm', () => {
    markOnboardingLeft()
    storage.set('onboarding_about_answered', 'true')

    startOnboardingPreview()

    expect(getStoredOnboardingVariant()).toBe('single_page')
    expect(hasLeftOnboarding()).toBe(false)
    expect(storage.has('onboarding_about_answered')).toBe(false)
    expect(getOnboardingPreview()).toBe('new')
  })

  it('remembers its environment once created', () => {
    startOnboardingPreview()
    setOnboardingPreviewEnvironment(3)
    expect(getOnboardingPreview()).toEqual({ environmentId: 3 })
  })

  it('ends when onboarding is left', () => {
    startOnboardingPreview()
    markOnboardingLeft()
    expect(getOnboardingPreview()).toBeNull()
  })
})
