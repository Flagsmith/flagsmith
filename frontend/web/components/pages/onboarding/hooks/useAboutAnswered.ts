import { useState } from 'react'
import { storageGet, storageSet } from 'common/safeLocalStorage'

const ABOUT_ANSWERED_KEY = 'onboarding_about_answered'

// Remembered per browser so a reload doesn't ask the questions again.
export const useAboutAnswered = (): [boolean, () => void] => {
  const [answered, setAnswered] = useState(
    () => storageGet(ABOUT_ANSWERED_KEY) === 'true',
  )
  const markAnswered = () => {
    storageSet(ABOUT_ANSWERED_KEY, 'true')
    setAnswered(true)
  }
  return [answered, markAnswered]
}
