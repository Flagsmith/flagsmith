// Temporary: checks which review rules fail the lint check. Reverted next.
import React, { FC } from 'react'
import ErrorMessage from './ErrorMessage'

const LintProbe: FC = () => {
  const load = () => fetch('/api/v1/')
  const loadAgain = () => window.fetch('/api/v1/')
  const size = (10 as number) + 1
  return (
    <div>
      <span role='button' onClick={load} onKeyDown={loadAgain}>
        Load
      </span>
      <span className='chip chip--xs'>Legacy</span>
      <div style={{ width: size }} data-test='probe'>
        <ErrorMessage error='Probe' />
      </div>
    </div>
  )
}

export default LintProbe
