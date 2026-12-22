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
}) => (
  <div className='code-card bg-surface-muted'>
    <div className='code-card__head d-flex align-items-center'>
      <div className='d-flex align-items-center gap-2'>{headerLeft}</div>
      {/* Compact: a quiet text button, as the card shares the page. */}
      <CopyButton
        theme={compact ? 'text' : undefined}
        text={code}
        className='ms-auto'
        aria-label={copyLabel}
        disabled={loading}
        onCopied={onCopy}
      >
        {compact ? 'Copy' : undefined}
      </CopyButton>
    </div>
    {loading ? (
      <CodePlaceholder className='p-3' widths={CODE_PLACEHOLDER_WIDTHS} />
    ) : (
      <div className={compact ? 'code-card__body--compact' : undefined}>
        <Highlight embedded forceExpanded className={language}>
          {code}
        </Highlight>
      </div>
    )}
  </div>
)

export default CodeCard
