import flagsmith from '@flagsmith/flagsmith'
import { OnboardingVariant, User } from 'common/types/responses'
import { storageGet, storageRemove, storageSet } from 'common/safeLocalStorage'

const TARGETING_KEY_STORAGE_KEY = 'onboarding_targeting_key'
const VARIANT_STORAGE_KEY = 'onboarding_variant'

// Invited users are left out through sign_up_type, since the invite cookie is
// missing on another device.
export const shouldDecideOnboardingEntry = (
  user: Pick<User, 'sign_up_type'>,
): boolean => !user.sign_up_type || user.sign_up_type === 'NO_INVITE'

export type OnboardingEntryDecision = {
  variant: OnboardingVariant
  targetingKey: string
}

/**
 * Decide which onboarding flow a new user enters, before their organisation
 * exists. The identifier keeps the same user in the same variant on any device,
 * and becomes the organisation's targeting key.
 *
 * Persists nothing: the caller races this against a timeout, and a late
 * decision must not be stored — by then the SDK identity may already be
 * the logged-in user, and the routing it should have driven has happened.
 * Pass an accepted result to `persistOnboardingEntry`.
 */
export async function decideOnboardingEntry(
  userId: number,
  email?: string,
): Promise<OnboardingEntryDecision> {
  const identifier = `onboarding.${userId}`
  // Only used to match segment overrides, not for bucketing. An override on
  // another trait needs that trait passed here too.
  // @ts-expect-error transient is missing from the SDK's identify type
  await flagsmith.identify(identifier, email ? { email } : {}, true)
  const flag = flagsmith.getExperimentFlag('onboarding_quickstart_flow')
  const variant: OnboardingVariant =
    flag?.enabled && flag.variant !== 'control' ? 'single_page' : 'control'
  return { targetingKey: identifier, variant }
}

/**
 * Store an accepted entry decision. The identifier becomes the
 * organisation's `targeting_key` at creation, pinning its bucketing to
 * this decision.
 */
export function persistOnboardingEntry(
  decision: OnboardingEntryDecision,
): OnboardingVariant {
  storageSet(TARGETING_KEY_STORAGE_KEY, decision.targetingKey)
  storageSet(VARIANT_STORAGE_KEY, decision.variant)
  return decision.variant
}

export const getStoredOnboardingVariant = (): OnboardingVariant | null => {
  const variant = storageGet(VARIANT_STORAGE_KEY)
  return variant === 'single_page' || variant === 'control' ? variant : null
}

export const getStoredOnboardingTargetingKey = (): string | null =>
  storageGet(TARGETING_KEY_STORAGE_KEY)

// Called once an organisation owns the key, so the user's later organisations
// get their own default key.
export const clearOnboardingTargetingKey = (): void =>
  storageRemove(TARGETING_KEY_STORAGE_KEY)

// On logout, so the next user in this browser gets their own decision.
export const clearOnboardingEntry = (): void => {
  storageRemove(TARGETING_KEY_STORAGE_KEY)
  storageRemove(VARIANT_STORAGE_KEY)
}

const LEFT_STORAGE_KEY = 'onboarding_left'
export const ABOUT_ANSWERED_STORAGE_KEY = 'onboarding_about_answered'
const PREVIEW_STORAGE_KEY = 'onboarding_preview'
const PREVIEW_PENDING = 'pending'

// Set when someone leaves the onboarding flow, by finishing or skipping. From
// then on Getting started is the hub page, not the flow again.
export const markOnboardingLeft = (): void => {
  storageSet(LEFT_STORAGE_KEY, 'true')
  storageRemove(PREVIEW_STORAGE_KEY)
}

export const hasLeftOnboarding = (): boolean =>
  storageGet(LEFT_STORAGE_KEY) === 'true'

// Onboarding never sends anyone to a project or organisation page, so being on
// one means they have left it. Covers people who left before the marker existed.
const APP_PAGE_PREFIXES = ['/project/', '/organisation/']

export const markOnboardingLeftOnAppPage = (pathname: string): void => {
  if (APP_PAGE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    markOnboardingLeft()
  }
}

// A preview runs onboarding again for an existing user, in an environment of
// its own so the connection starts from scratch. 'new' until it exists.
export type OnboardingPreview = 'new' | { environmentId: number } | null

// Staging and local only, so production users and the experiment never see it.
export const isOnboardingPreviewRequest = (
  search: string,
  env: string,
): boolean =>
  (env === 'staging' || env === 'dev') &&
  new URLSearchParams(search).get('preview') === 'onboarding'

export const startOnboardingPreview = (): void => {
  storageSet(VARIANT_STORAGE_KEY, 'single_page')
  storageRemove(LEFT_STORAGE_KEY)
  storageRemove(ABOUT_ANSWERED_STORAGE_KEY)
  storageSet(PREVIEW_STORAGE_KEY, PREVIEW_PENDING)
}

export const getOnboardingPreview = (): OnboardingPreview => {
  const value = storageGet(PREVIEW_STORAGE_KEY)
  if (value === PREVIEW_PENDING) return 'new'
  const environmentId = Number(value)
  return value && Number.isInteger(environmentId) ? { environmentId } : null
}

// A reload then resumes the preview environment instead of creating another.
export const setOnboardingPreviewEnvironment = (environmentId: number): void =>
  storageSet(PREVIEW_STORAGE_KEY, `${environmentId}`)
