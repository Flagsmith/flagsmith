// Which connect banner the features page shows (new_flow only):
//   waiting: the environment has no evaluation yet. "I'll connect later"
//     hides it for SNOOZE_MS, then it comes back.
//   live: "You're live" from the first evaluation until LIVE_FOR_MS after
//     it, or until the user closes it for that environment.
//   none: anything else, including while the status loads or fails.
// To change how long either lasts, change the constants below; the tests
// read them, so they follow. The storage keys live in useConnectBanner.
export type ConnectBannerView = 'none' | 'waiting' | 'live'

// How long "I'll connect later" hides the reminder.
export const SNOOZE_MS = 24 * 60 * 60 * 1000
// How long "You're live" shows after the first evaluation.
export const LIVE_FOR_MS = 7 * 24 * 60 * 60 * 1000

type ConnectBannerInput = {
  // undefined while the status loads; null until the app's first evaluation.
  firstEvaluatedAt: string | null | undefined
  isError: boolean
  now: number
  snoozedUntil: number | null
  dismissed: boolean
}

// A failed or pending status shows nothing, so it never reads as "not connected".
export const getConnectBannerView = ({
  dismissed,
  firstEvaluatedAt,
  isError,
  now,
  snoozedUntil,
}: ConnectBannerInput): ConnectBannerView => {
  if (isError || firstEvaluatedAt === undefined) return 'none'
  if (firstEvaluatedAt === null) {
    return snoozedUntil !== null && now < snoozedUntil ? 'none' : 'waiting'
  }
  const liveFor = now - Date.parse(firstEvaluatedAt)
  return dismissed || liveFor >= LIVE_FOR_MS ? 'none' : 'live'
}
