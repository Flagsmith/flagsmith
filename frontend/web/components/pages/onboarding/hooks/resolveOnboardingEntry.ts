import API from 'project/api'
import Constants from 'common/constants'
import { getStore } from 'common/store'
import { getProfile } from 'common/services/useProfile'
import { OnboardingVariant } from 'common/types/responses'
import {
  decideOnboardingEntry,
  getStoredOnboardingVariant,
  OnboardingEntryDecision,
  persistOnboardingEntry,
  shouldDecideOnboardingEntry,
} from 'common/utils/onboardingEntry'

const DECISION_TIMEOUT_MS = 2000

const decide = async (): Promise<OnboardingEntryDecision | null | 'error'> => {
  const { data: user } = await getProfile(getStore(), {})
  if (!user) {
    return 'error'
  }
  if (!shouldDecideOnboardingEntry(user)) {
    return null
  }
  return decideOnboardingEntry(user.id, user.email)
}

/**
 * Which onboarding flow a user with no organisation enters: a stored
 * variant, a new decision, or control when no decision arrives in time.
 */
export const resolveOnboardingEntry = async (): Promise<OnboardingVariant> => {
  try {
    const storedVariant = getStoredOnboardingVariant()
    if (storedVariant) {
      API.trackTraits({ onboarding_variant: storedVariant })
      return storedVariant
    }

    // Capped so a slow API can't block the redirect.
    const result = await Promise.race([
      decide().catch((): 'error' => 'error'),
      new Promise<'timeout'>((resolve) =>
        setTimeout(() => resolve('timeout'), DECISION_TIMEOUT_MS),
      ),
    ])
    const failed = result === 'error' || result === 'timeout'
    if (failed) {
      API.trackEvent({
        ...Constants.events.ONBOARDING_ENTRY_FALLBACK,
        extra: { reason: result },
      })
    }
    const decision = failed ? null : result
    const variant = decision ? persistOnboardingEntry(decision) : 'control'
    // Label both arms at the decision, before control's /create step.
    if (decision) {
      API.trackTraits({ onboarding_variant: variant })
    }
    return variant
  } finally {
    // Restore the logged-in identity for the rest of the app, also when an
    // earlier restore failed.
    Promise.resolve(API.flagsmithIdentify()).catch(() => {})
  }
}
