export type OfflineStepState =
  | 'client'
  | 'loading'
  | 'error'
  | 'ready'
  | 'no-key'
  | 'no-key-ask-admin'

type OfflineStepInput = {
  serverSide: boolean
  isLoading: boolean
  isError: boolean
  hasKey: boolean
  isAdmin: boolean
}

// A client-side SDK needs nothing more; a server-side one needs a server-side
// key, which only environment admins can list and create.
export const getOfflineStepState = ({
  hasKey,
  isAdmin,
  isError,
  isLoading,
  serverSide,
}: OfflineStepInput): OfflineStepState => {
  if (!serverSide) return 'client'
  if (isLoading) return 'loading'
  if (isError) return 'error'
  if (hasKey) return 'ready'
  return isAdmin ? 'no-key' : 'no-key-ask-admin'
}
