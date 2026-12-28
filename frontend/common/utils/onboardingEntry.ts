import flagsmith from '@flagsmith/flagsmith'
import { OnboardingVariant, User } from 'common/types/responses'
import { storageGet, storageRemove, storageSet } from 'common/safeLocalStorage'

// The experiment that decides the onboarding flow, and the flag behind it.
export const ONBOARDING_EXPERIMENT_FLAG = 'onboarding_new_flow'

const TARGETING_KEY_STORAGE_KEY = 'onboarding_targeting_key'
const VARIANT_STORAGE_KEY = 'onboarding_flow_variant'
// Set once the user has seen the role and goal questions, answered or not.
export const ABOUT_ANSWERED_STORAGE_KEY = 'onboarding_about_answered'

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
  const flag = flagsmith.getExperimentFlag(ONBOARDING_EXPERIMENT_FLAG)
  const variant: OnboardingVariant =
    flag?.enabled && flag.variant === 'new_flow' ? 'new_flow' : 'control'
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
  return variant === 'new_flow' || variant === 'control' ? variant : null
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
  storageRemove(ABOUT_ANSWERED_STORAGE_KEY)
}

// Staging and local only, so production users and the experiment never see it.
export const isOnboardingPreviewRequest = (
  search: string,
  env: string,
): boolean =>
  (env === 'staging' || env === 'dev') &&
  new URLSearchParams(search).get('preview') === 'onboarding'

// Puts this browser in the new flow from the start, so /getting-started shows
// it with the questions again.
export const startOnboardingPreview = (): void => {
  storageSet(VARIANT_STORAGE_KEY, 'new_flow')
  storageRemove(ABOUT_ANSWERED_STORAGE_KEY)
}
