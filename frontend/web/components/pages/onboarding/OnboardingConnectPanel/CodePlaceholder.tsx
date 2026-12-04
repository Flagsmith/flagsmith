import React, { FC } from 'react'
import cn from 'classnames'
import Skeleton from 'components/Skeleton'

type CodePlaceholderProps = {
  // One skeleton line per width.
  widths: string[]
  className?: string
}

// Shown in place of code while setup creates the environment key.
const CodePlaceholder: FC<CodePlaceholderProps> = ({ className, widths }) => (
  <div
    className={cn('d-flex flex-column gap-2', className)}
    role='status'
    aria-label='Setting up your environment key'
  >
    {widths.map((width, index) => (
      <Skeleton key={index} width={width} />
    ))}
  </div>
)

export default CodePlaceholder
