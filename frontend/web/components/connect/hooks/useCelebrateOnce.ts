import { useCallback, useEffect, useState } from 'react'
import { storageGet, storageSet } from 'common/safeLocalStorage'

const celebratedKey = (environmentKey: string) =>
  `first_evaluation_celebrated_${environmentKey}`

// The first evaluation is celebrated once per environment, wherever it is
// seen first (setup or the features page).
export const useCelebrateOnce = (environmentKey: string, landed: boolean) => {
  // The environment this visit started celebrating, so marking it as seen
  // doesn't cut the confetti short.
  const [startedFor, setStartedFor] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const seenBefore =
    !!environmentKey && storageGet(celebratedKey(environmentKey)) === 'true'
  const celebrating =
    landed &&
    !!environmentKey &&
    !done &&
    (startedFor === environmentKey || !seenBefore)

  useEffect(() => {
    if (!celebrating || startedFor === environmentKey) return
    storageSet(celebratedKey(environmentKey), 'true')
    setStartedFor(environmentKey)
  }, [celebrating, environmentKey, startedFor])

  return { celebrating, stop: useCallback(() => setDone(true), []) }
}
