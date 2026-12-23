import React, { FC, useEffect } from 'react'
import './Confetti.scss'

const PIECES = Array.from({ length: 48 }, (_, index) => index)
// Longest delay (1.2s) plus the fall (3.4s), so no piece is cut off.
const DURATION_MS = 4700

type ConfettiProps = {
  onDone: () => void
}

// One burst for the first evaluation. Positions and colours come from the
// stylesheet; reduced motion hides it.
const Confetti: FC<ConfettiProps> = ({ onDone }) => {
  useEffect(() => {
    const timer = window.setTimeout(onDone, DURATION_MS)
    return () => window.clearTimeout(timer)
  }, [onDone])

  return (
    <div className='confetti' aria-hidden>
      {PIECES.map((index) => (
        <span key={index} className='confetti__piece' />
      ))}
    </div>
  )
}

export default Confetti
