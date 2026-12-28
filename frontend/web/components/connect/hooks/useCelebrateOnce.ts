import { useCallback, useEffect, useState } from 'react'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import { celebratedStorageKey, isCelebrating } from './celebration'

// The first evaluation is celebrated once per environment, wherever it's seen
// first. The key can arrive after the evaluation, so it waits for both.
export const useCelebrateOnce = (environmentKey: string, landed: boolean) => {
  const [startedFor, setStartedFor] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const seenBefore =
    !!environmentKey &&
    storageGet(celebratedStorageKey(environmentKey)) === 'true'
  const celebrating = isCelebrating({
    done,
    environmentKey,
    landed,
    seenBefore,
    startedFor,
  })

  useEffect(() => {
    if (!celebrating || startedFor === environmentKey) return
    storageSet(celebratedStorageKey(environmentKey), 'true')
    setStartedFor(environmentKey)
  }, [celebrating, environmentKey, startedFor])

  return { celebrating, stop: useCallback(() => setDone(true), []) }
}
