import { storageGet, storageSet } from 'common/safeLocalStorage'

// The features page connect banner's choices, per environment, in localStorage,
// so they hold across reloads in this browser. Keyed by the environment id,
// which stays the same if its key is rotated. Renaming a key resets what users
// already chose.
const snoozedKey = (environmentId: number) =>
  `connect_banner_snoozed_until_${environmentId}`
const dismissedKey = (environmentId: number) =>
  `connect_banner_dismissed_${environmentId}`

export const readSnoozedUntil = (environmentId: number): number | null =>
  Number(storageGet(snoozedKey(environmentId))) || null

export const storeSnoozedUntil = (environmentId: number, until: number) =>
  storageSet(snoozedKey(environmentId), String(until))

export const readBannerDismissed = (environmentId: number): boolean =>
  storageGet(dismissedKey(environmentId)) === 'true'

// Also called by setup, so "You're live" doesn't repeat after it.
export const dismissBanner = (environmentId: number) =>
  storageSet(dismissedKey(environmentId), 'true')
