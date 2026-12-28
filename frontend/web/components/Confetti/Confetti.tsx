import React, { FC, useEffect } from 'react'
import './Confetti.scss'

// burst: the first evaluation. small: a quick nod, e.g. after a step.
export type ConfettiSize = 'burst' | 'small'

const PIECE_COUNT: Record<ConfettiSize, number> = { burst: 48, small: 16 }
// Longest delay (1.2s) plus the fall (3.4s), so no piece is cut off.
const DURATION_MS = 4700

type ConfettiProps = {
  size?: ConfettiSize
  onDone: () => void
}

// Decorative. Positions and colours come from the stylesheet, and reduced
// motion hides it, so any message it goes with has to stand on its own.
const Confetti: FC<ConfettiProps> = ({ onDone, size = 'burst' }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [onDone])

  return (
    <div className='confetti' aria-hidden>
      {Array.from({ length: PIECE_COUNT[size] }, (_, index) => (
        <span key={index} className='confetti__piece' />
      ))}
    </div>
  )
}

export default Confetti
