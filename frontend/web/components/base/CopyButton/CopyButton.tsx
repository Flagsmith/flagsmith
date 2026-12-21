import React, { FC, ReactNode } from 'react'
import Button, { ButtonType } from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import { useCopyFeedback } from 'common/hooks/useCopyFeedback'

export type CopyButtonProps = {
  text: string
  children?: ReactNode
  theme?: ButtonType['theme']
  size?: ButtonType['size']
  // Fires only once the clipboard write succeeded.
  onCopied?: () => void
  disabled?: boolean
  className?: string
  // Names the button when several share the same visible label.
  'aria-label'?: string
}

// Copies `text` and flashes "Copied" in place of the label. The label sits in
// a polite live region so screen readers hear the change.
const CopyButton: FC<CopyButtonProps> = ({
  'aria-label': ariaLabel,
  children = 'Copy Code',
  className,
  disabled,
  onCopied,
  size = 'small',
  text,
  theme = 'primary',
}) => {
  const { copied, copy } = useCopyFeedback()

  return (
    <Button
      theme={theme}
      size={size}
      className={className}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={async () => {
        if (await copy(text)) {
          onCopied?.()
        }
      }}
    >
      <span
        className='d-inline-flex align-items-center gap-1'
        aria-live='polite'
      >
        <Icon name='copy' width={14} />
        {copied ? 'Copied' : children}
      </span>
    </Button>
  )
}

export default CopyButton
