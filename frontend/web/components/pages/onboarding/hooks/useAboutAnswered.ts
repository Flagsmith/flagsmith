import { useState } from 'react'
import { storageGet, storageSet } from 'common/safeLocalStorage'
import { ABOUT_ANSWERED_STORAGE_KEY } from 'common/utils/onboardingEntry'

// Per browser, so a reload doesn't ask the questions again.
export const useAboutAnswered = (): [boolean, () => void] => {
  const [answered, setAnswered] = useState(
    () => storageGet(ABOUT_ANSWERED_STORAGE_KEY) === 'true',
  )
  const markAnswered = () => {
    storageSet(ABOUT_ANSWERED_STORAGE_KEY, 'true')
    setAnswered(true)
  }
  return [answered, markAnswered]
}
