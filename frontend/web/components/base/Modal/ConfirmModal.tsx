import { FC, ReactNode, useState } from 'react'
import Button from 'components/base/forms/Button'
import { BodyText } from 'components/base/typography'
import Modal from './Modal'

export type ConfirmModalProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  // One or two sentences on what happens
  body: ReactNode
  confirmLabel: string
  cancelLabel?: string
  // Uses the danger button, for actions that can't be undone
  destructive?: boolean
  // Closes once it resolves; a rejection keeps the modal open
  onConfirm: () => void | Promise<unknown>
  // Extra content, such as a choice the action depends on
  children?: ReactNode
}

const ConfirmModal: FC<ConfirmModalProps> = ({
  body,
  cancelLabel = 'Cancel',
  children,
  confirmLabel,
  destructive,
  onConfirm,
  onOpenChange,
  open,
  title,
}) => {
  const [isBusy, setIsBusy] = useState(false)

  const confirm = async () => {
    setIsBusy(true)
    try {
      await onConfirm()
      onOpenChange(false)
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size='sm'
      footer={
        <>
          <Button theme='secondary' onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            theme={destructive ? 'danger' : 'primary'}
            isLoading={isBusy}
            onClick={confirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <BodyText muted>{body}</BodyText>
      {children}
    </Modal>
  )
}

export default ConfirmModal
