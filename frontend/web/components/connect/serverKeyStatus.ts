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
  // A key already loaded stays usable even if a later refresh fails.
  if (key) return 'ready'
  // A failed request never reads as "no key", or an admin could create a
  // second one. A failed permission check would tell an admin to ask an admin.
  if (permissionFailed || listFailed || createFailed) return 'error'
  return 'missing'
}
