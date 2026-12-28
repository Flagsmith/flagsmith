export type ServerKeyStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error'

type ServerKeyInputs = {
  // A server-side SDK was picked.
  wanted: boolean
  checkingPermission: boolean
  permissionFailed: boolean
  listing: boolean
  listFailed: boolean
  key: string | null
  creating: boolean
  createFailed: boolean
}

export const getServerKeyStatus = ({
  checkingPermission,
  createFailed,
  creating,
  key,
  listFailed,
  listing,
  permissionFailed,
  wanted,
}: ServerKeyInputs): ServerKeyStatus => {
  if (!wanted) return 'idle'
  if (checkingPermission || listing || creating) return 'loading'
  // A failed permission check never shows a key, even one loaded earlier.
  if (permissionFailed) return 'error'
  // A key already loaded stays usable even if a later refresh fails.
  if (key) return 'ready'
  // A failed request never reads as "no key", or an admin could create a
  // second one.
  if (listFailed || createFailed) return 'error'
  return 'missing'
}

// Only while ready, so a failed check or lost access never shows a key.
export const getVisibleServerKey = (
  status: ServerKeyStatus,
  key: string | null,
): string | null => (status === 'ready' ? key : null)

// A user who lost admin may still have the list cached; never read it then.
export const getLoadedServerKey = (
  canCreate: boolean,
  keys: { key: string }[] | undefined,
): string | null => (canCreate ? keys?.[0]?.key ?? null : null)
