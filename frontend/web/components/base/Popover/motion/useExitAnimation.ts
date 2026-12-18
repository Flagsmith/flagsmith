import { AnimationEvent, useEffect, useState } from 'react'
import { prefersReducedMotion } from './prefersReducedMotion'

// Keeps a panel mounted while it animates out. With reduced motion nothing
// animates, so it goes at once
export const useExitAnimation = (open: boolean) => {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true)
  const closing = mounted && !open

  useEffect(() => {
    if (closing && prefersReducedMotion()) setMounted(false)
  }, [closing])

  const onExitEnd = (e: AnimationEvent<HTMLElement>) => {
    if (closing && e.target === e.currentTarget) setMounted(false)
  }

  return { closing, mounted, onExitEnd }
}
