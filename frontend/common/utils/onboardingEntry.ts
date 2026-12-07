import flagsmith from '@flagsmith/flagsmith'
import { OnboardingVariant, User } from 'common/types/responses'
import { storageGet, storageRemove, storageSet } from 'common/safeLocalStorage'

const TARGETING_KEY_STORAGE_KEY = 'onboarding_targeting_key'
const VARIANT_STORAGE_KEY = 'onboarding_variant'

// Invited users join their organisation through the invite, so they never
// get an entry decision. The invite cookie is missing on another device, so
// this reads how the account was created instead.
export const isInvitedUser = (
  user: Pick<User, 'sign_up_type'> | undefined,
): boolean => !!user?.sign_up_type && user.sign_up_type !== 'NO_INVITE'

export type OnboardingEntryDecision = {
  variant: OnboardingVariant
  targetingKey: string
}

/**
 * Decide which onboarding flow a new user enters, before their organisation
 * exists. Reads the flag under an identifier derived from the user (recording
 * the exposure), so every decision for that user lands in the same variant on
 * any device, and the organisation gets the same identifier as its targeting
 * key.
 *
 * Persists nothing: the caller races this against a timeout, and a late
 * decision must not be stored — by then the SDK identity may already be
 * the logged-in user, and the routing it should have driven has happened.
 * Call `resolveOnboardingVariant` with the result.
 */
export async function decideOnboardingEntry(
  userId: number,
  email?: string,
): Promise<OnboardingEntryDecision> {
  const identifier = `onboarding.${userId}`
  // The email is only used to match segment overrides, not for bucketing. An
  // override on another trait needs that trait passed here too.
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

// A stored variant wins over a new decision, so a reload during onboarding
// routes without asking the flags API again.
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
