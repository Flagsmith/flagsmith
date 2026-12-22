import { useCallback, useEffect, useState } from 'react'
import { storageGet, storageSet } from 'common/safeLocalStorage'

const celebratedKey = (environmentKey: string) =>
  `first_evaluation_celebrated_${environmentKey}`

// The first evaluation is celebrated once per environment, wherever it is
// seen first (setup or the features page).
export const useCelebrateOnce = (environmentKey: string, landed: boolean) => {
  const [alreadyCelebrated] = useState(
    () => storageGet(celebratedKey(environmentKey)) === 'true',
  )
  const [done, setDone] = useState(false)
  const celebrating = landed && !alreadyCelebrated && !done

  useEffect(() => {
    if (celebrating) storageSet(celebratedKey(environmentKey), 'true')
  }, [celebrating, environmentKey])

  return { celebrating, stop: useCallback(() => setDone(true), []) }
}
