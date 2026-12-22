import React, { FC, ReactNode } from 'react'
import CopyButton from 'components/base/CopyButton'
import Highlight from 'components/Highlight'
import CodePlaceholder from 'components/connect/CodePlaceholder'
import './CodeCard.scss'

export type CodeCardProps = {
  code: string
  // highlight.js language for the body.
  language: string
  headerLeft?: ReactNode
  // Drives the verify checklist.
  onCopy?: () => void
  // Accessible name; the visible "Copy Code" label is identical on every card.
  copyLabel?: string
  // Setup still running: no environment key yet.
  loading?: boolean
  // Caps the code's height and scrolls inside, for pages where it shares space.
  compact?: boolean
}

const CODE_PLACEHOLDER_WIDTHS = ['60%', '85%', '45%', '70%']

const CodeCard: FC<CodeCardProps> = ({
  code,
  compact,
  copyLabel,
  headerLeft,
  language,
  loading,
  onCopy,
}) => {
  const body = loading ? (
    <CodePlaceholder className='p-3' widths={CODE_PLACEHOLDER_WIDTHS} />
  ) : (
    <Highlight embedded forceExpanded className={language}>
      {code}
    </Highlight>
  )

  // Compact: no header bar, a quiet copy icon in the corner, and a capped
  // height, for pages where the card shares the space.
  if (compact) {
    return (
      <div className='code-card code-card--compact bg-surface-muted'>
        <CopyButton
          theme='text'
          text={code}
          className='code-card__copy'
          aria-label={copyLabel}
          disabled={loading}
          onCopied={onCopy}
        >
          {''}
        </CopyButton>
        <div className='code-card__body--compact'>{body}</div>
      </div>
    )
  }

  return (
    <div className='code-card bg-surface-muted'>
      <div className='code-card__head d-flex align-items-center'>
        <div className='d-flex align-items-center gap-2'>{headerLeft}</div>
        <CopyButton
          text={code}
          className='ms-auto'
          aria-label={copyLabel}
          disabled={loading}
          onCopied={onCopy}
        />
      </div>
      {body}
    </div>
  )
}

export default CodeCard
