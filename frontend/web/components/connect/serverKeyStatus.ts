export type ServerKeyStatus = 'idle' | 'loading' | 'ready' | 'missing' | 'error'

type ServerKeyInputs = {
  // A server-side SDK was picked.
  wanted: boolean
  checkingPermission: boolean
  listing: boolean
  listFailed: boolean
  key: string | null
  creating: boolean
  createFailed: boolean
  autoCreating: boolean
}

// Create only once, and only when the list loaded and came back empty. A failed
// list never reads as "no key", or an admin could end up with two.
export const shouldAutoCreate = ({
  createTried,
  listEmpty,
}: {
  listEmpty: boolean
  createTried: boolean
}): boolean => listEmpty && !createTried

export const getServerKeyStatus = ({
  autoCreating,
  checkingPermission,
  createFailed,
  creating,
  key,
  listFailed,
  listing,
  wanted,
}: ServerKeyInputs): ServerKeyStatus => {
  if (!wanted) return 'idle'
  if (checkingPermission || listing || creating || autoCreating)
    return 'loading'
  if (listFailed || createFailed) return 'error'
  return key ? 'ready' : 'missing'
}
