// Who gets a session replay. The quota goes to activation: how new users get
// from signup, through onboarding, to their first project.

// Read from the session_replay remote config, so the rules change without a
// deploy. Anything missing or invalid there falls back to these defaults.
export type ReplayRules = {
  // false stops all recording, for when the quota runs low
  enabled: boolean
  // Logged in: record every page during a user's first days
  newUserDays: number
  // Logged out: record only the pages on the way in
  entryPages: string[]
  entryPagePrefixes: string[]
}

export const DEFAULT_REPLAY_RULES: ReplayRules = {
  enabled: true,
  entryPagePrefixes: ['/oauth/', '/activate/'],
  entryPages: ['/', '/signup', '/login', '/saml'],
  newUserDays: 7,
}

const DAY_MS = 24 * 60 * 60 * 1000

export type ReplayContext = {
  pathname: string
  // Set once the logged-in user has loaded
  dateJoined: string | undefined
  // A stored token with no user yet means a returning user is loading, and
  // boot parks them on /?redirect=, which is not a way in.
  hasToken: boolean
  now?: number
  rules?: ReplayRules
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isStringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'string')

// Keeps each valid field from the remote config, defaults for the rest
export const parseReplayRules = (value: unknown): ReplayRules => {
  if (!isRecord(value)) {
    return DEFAULT_REPLAY_RULES
  }
  const { enabled, entryPagePrefixes, entryPages, newUserDays } = value
  return {
    enabled:
      typeof enabled === 'boolean' ? enabled : DEFAULT_REPLAY_RULES.enabled,
    entryPagePrefixes: isStringList(entryPagePrefixes)
      ? entryPagePrefixes
      : DEFAULT_REPLAY_RULES.entryPagePrefixes,
    entryPages: isStringList(entryPages)
      ? entryPages
      : DEFAULT_REPLAY_RULES.entryPages,
    newUserDays:
      typeof newUserDays === 'number' &&
      Number.isFinite(newUserDays) &&
      newUserDays >= 0
        ? newUserDays
        : DEFAULT_REPLAY_RULES.newUserDays,
  }
}

const isNewUser = (dateJoined: string, now: number, days: number): boolean => {
  const joinedAt = new Date(dateJoined).getTime()
  return !Number.isNaN(joinedAt) && now - joinedAt <= days * DAY_MS
}

const isEntryPage = (pathname: string, rules: ReplayRules): boolean =>
  rules.entryPages.includes(pathname) ||
  rules.entryPagePrefixes.some((prefix) => pathname.startsWith(prefix))

export const shouldRecordReplay = ({
  dateJoined,
  hasToken,
  now = Date.now(),
  pathname,
  rules = DEFAULT_REPLAY_RULES,
}: ReplayContext): boolean => {
  if (!rules.enabled) {
    return false
  }
  if (dateJoined) {
    return isNewUser(dateJoined, now, rules.newUserDays)
  }
  if (hasToken) {
    return false
  }
  return isEntryPage(pathname, rules)
}
