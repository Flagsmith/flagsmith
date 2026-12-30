import { useCallback, useEffect, useState } from 'react'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import { celebratedStorageKey, isCelebrating } from './celebration'

// The environment can arrive after the evaluation, so it waits for both.
export const useCelebrateOnce = (
  environmentId: number | null,
  landed: boolean,
) => {
  const [startedFor, setStartedFor] = useState<number | null>(null)
  const [doneFor, setDoneFor] = useState<number | null>(null)
  const seenBefore =
    environmentId !== null &&
    storageGet(celebratedStorageKey(environmentId)) === 'true'
  const celebrating = isCelebrating({
    doneFor,
    environmentId,
    landed,
    seenBefore,
    startedFor,
  })

  useEffect(() => {
    if (!celebrating || environmentId === null || startedFor === environmentId)
      return
    storageSet(celebratedStorageKey(environmentId), 'true')
    setStartedFor(environmentId)
  }, [celebrating, environmentId, startedFor])

  const stop = useCallback(() => setDoneFor(environmentId), [environmentId])
  // Stays true after the confetti, so text that goes with it doesn't change.
  const celebrated = environmentId !== null && startedFor === environmentId
  return { celebrated, celebrating, stop }
}
