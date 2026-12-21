import { useEffect, useRef, useState } from 'react'
import copyToClipboard from 'common/utils/copyToClipboard'

// Copy text to the clipboard and flash a "copied" flag for `duration` ms. The
// timer is cleared on unmount so switching tabs mid-flash doesn't setState on an
// unmounted component, and `copied` is meant to drive an aria-live announcement.
export const useCopyFeedback = (duration = 1500) => {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  // Resolves true only once the clipboard write succeeded; a failure is
  // already toasted by copyToClipboard.
  const copy = async (text: string): Promise<boolean> => {
    try {
      await copyToClipboard(text)
    } catch {
      return false
    }
    setCopied(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setCopied(false), duration)
    return true
  }

  return { copied, copy }
}
