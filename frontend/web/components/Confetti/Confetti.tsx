import { FC, useEffect } from 'react'
import confetti, { Options } from 'canvas-confetti'

// burst: the first evaluation. small: a quick nod, e.g. after a step.
export type ConfettiSize = 'burst' | 'small'

const OPTIONS: Record<ConfettiSize, Options> = {
  burst: { origin: { y: 0.35 }, particleCount: 160, spread: 100 },
  small: { origin: { y: 0.4 }, particleCount: 50, spread: 60 },
}
// Long enough for the last pieces to fall out of view.
const DURATION_MS = 3500
// Above every modal and overlay, until the z-index scale lands (ENG-1415).
const Z_INDEX = 2000000000002

type ConfettiProps = {
  size?: ConfettiSize
  onDone: () => void
}

// Decorative, and off under reduced motion, so any message it goes with has
// to stand on its own.
const Confetti: FC<ConfettiProps> = ({ onDone, size = 'burst' }) => {
  useEffect(() => {
    confetti({
      ...OPTIONS[size],
      disableForReducedMotion: true,
      zIndex: Z_INDEX,
    })
    const timer = window.setTimeout(onDone, DURATION_MS)
    return () => {
      window.clearTimeout(timer)
      confetti.reset()
    }
  }, [onDone, size])

  return null
}

export default Confetti
