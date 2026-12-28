export type FlagLoadState = {
  isError: boolean
  // The query to refetch. The states query only runs once the flag is found.
  retry: 'flags' | 'states' | null
}

export const getFlagLoadState = (
  flagsFailed: boolean,
  statesFailed: boolean,
): FlagLoadState => {
  if (flagsFailed) return { isError: true, retry: 'flags' }
  if (statesFailed) return { isError: true, retry: 'states' }
  return { isError: false, retry: null }
}
