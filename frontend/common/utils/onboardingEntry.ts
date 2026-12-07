import flagsmith from '@flagsmith/flagsmith'
import { OnboardingVariant, User } from 'common/types/responses'
import { storageGet, storageRemove, storageSet } from 'common/safeLocalStorage'

const TARGETING_KEY_STORAGE_KEY = 'onboarding_targeting_key'
const VARIANT_STORAGE_KEY = 'onboarding_variant'
const NEW_SIGNUP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000

// A new signup gets an onboarding entry decision. The login mark is only set
// when logging in from the activation page or through a new OAuth account, so
// a recent date_joined also counts: the first login often comes from another
// tab or device. Invited users are left out, since the invite cookie that
// joins them to their organisation is missing on another device.
export const isNewSignup = (
  user:
    | Pick<User, 'date_joined' | 'isGettingStarted' | 'sign_up_type'>
    | undefined,
  now = Date.now(),
): boolean => {
  if (!user || (user.sign_up_type && user.sign_up_type !== 'NO_INVITE')) {
    return false
  }
  return (
    !!user.isGettingStarted ||
    (!!user.date_joined &&
      now - new Date(user.date_joined).getTime() < NEW_SIGNUP_WINDOW_MS)
  )
}

export type OnboardingEntryDecision = {
  variant: OnboardingVariant
  targetingKey: string | null
}

/**
 * Decide which onboarding flow a new user enters, before their organisation
 * exists. Identifies with an empty identifier so the API assigns a
 * pseudorandom one and reads the flag under it (recording the exposure).
 *
 * Persists nothing: the caller races this against a timeout, and a late
 * decision must not be stored — by then the SDK identity may already be
 * the logged-in user, and the routing it should have driven has happened.
 * Call `resolveOnboardingVariant` with the result.
 */
export async function decideOnboardingEntry(
  email?: string,
): Promise<OnboardingEntryDecision> {
  // Only used to match segment overrides, not for bucketing. An override on
  // another trait needs that trait passed here too.
  // @ts-expect-error transient is missing from the SDK's identify type
  await flagsmith.identify('', email ? { email } : {}, true)
  const flag = flagsmith.getExperimentFlag('onboarding_quickstart_flow')
  const identifier = flagsmith.getContext().identity?.identifier
  const variant: OnboardingVariant =
    flag?.enabled && flag.variant !== 'control' ? 'single_page' : 'control'
  return { targetingKey: identifier ? String(identifier) : null, variant }
}

/**
 * Store an accepted entry decision. The identifier becomes the
 * organisation's `targeting_key` at creation, pinning its bucketing to
 * this decision. Returns the effective variant: a non-control variant
 * without an assigned identifier cannot be pinned, so it downgrades to
 * `control`.
 */
export function persistOnboardingEntry(
  decision: OnboardingEntryDecision,
): OnboardingVariant {
  const variant =
    decision.variant !== 'control' && !decision.targetingKey
      ? 'control'
      : decision.variant
  if (decision.targetingKey) {
    storageSet(TARGETING_KEY_STORAGE_KEY, decision.targetingKey)
  }
  storageSet(VARIANT_STORAGE_KEY, variant)
  return variant
}

// A stored variant wins over a new decision. A reload during onboarding logs
// in again without isGettingStarted, and must not send a single_page user to
// /create.
export const resolveOnboardingVariant = (
  stored: OnboardingVariant | null,
  decision: OnboardingEntryDecision | null,
): OnboardingVariant =>
  stored ?? (decision ? persistOnboardingEntry(decision) : 'control')

export const getStoredOnboardingVariant = (): OnboardingVariant | null => {
  const variant = storageGet(VARIANT_STORAGE_KEY)
  return variant === 'single_page' || variant === 'control' ? variant : null
}

export const getStoredOnboardingTargetingKey = (): string | null =>
  storageGet(TARGETING_KEY_STORAGE_KEY)

// Called once an organisation owns the key; a later organisation must not
// reuse it, or two organisations would share one experiment subject.
export const clearOnboardingTargetingKey = (): void =>
  storageRemove(TARGETING_KEY_STORAGE_KEY)

// On logout, so the next user in this browser gets their own decision.
export const clearOnboardingEntry = (): void => {
  storageRemove(TARGETING_KEY_STORAGE_KEY)
  storageRemove(VARIANT_STORAGE_KEY)
}
