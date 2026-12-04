// Replay quota is spent on new users: their first days, from signup through
// onboarding into the project, are what we want to watch.
export const NEW_USER_DAYS = 7

const DAY_MS = 24 * 60 * 60 * 1000

// Logged-out routes on the way in: signup, login and email activation.
const ENTRY_ROUTES = [
  /^\/$/,
  /^\/signup(\/|$)/,
  /^\/login(\/|$)/,
  /^\/oauth\//,
  /^\/saml(\/|$)/,
  /^\/activate\//,
]

export type ReplayContext = {
  pathname: string
  dateJoined: string | undefined
  // A stored token with no user yet means a returning user is loading, and
  // boot parks them on /?redirect=, which is not a way in.
  hasToken: boolean
  now?: number
}

export const shouldRecordReplay = ({
  dateJoined,
  hasToken,
  now = Date.now(),
  pathname,
}: ReplayContext): boolean => {
  if (dateJoined) {
    const joinedAt = new Date(dateJoined).getTime()
    return !Number.isNaN(joinedAt) && now - joinedAt <= NEW_USER_DAYS * DAY_MS
  }
  if (hasToken) {
    return false
  }
  return ENTRY_ROUTES.some((route) => route.test(pathname))
}
