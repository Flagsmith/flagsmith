import { Modal, ModalBody } from 'reactstrap'
import React, { FC, ReactNode, useState } from 'react'
import ModalHeader from './ModalHeader'

interface ModalDefault {
  title: ReactNode
  isOpen: boolean
  onDismiss: () => void
  toggle: () => void
  zIndex?: number
  children: ReactNode
  className?: string
  headerExtra?: ReactNode
}

export let interceptClose: (() => Promise<boolean>) | null = null
export const setInterceptClose = (promise: (() => Promise<any>) | null) => {
  interceptClose = promise
}

let cb: ((title: ReactNode) => void) | undefined
export const setModalTitle = (title: ReactNode) => {
  cb?.(title)
}
const ModalDefault: FC<ModalDefault> = ({
  children,
  className,
  headerExtra,
  isOpen,
  onClosed,
  onDismiss,
  title: _title,
  toggle,
}) => {
  const [title, setTitle] = useState(_title)
  cb = setTitle
  const onDismissClick = async () => {
    if (interceptClose) {
      const shouldClose = await interceptClose()
      if (!shouldClose) {
        return
      }
      interceptClose = null
    }
    if (onDismiss) {
      onDismiss()
    }
    toggle()
  }
  return (
    <Modal
      className={
        !className?.includes('side-modal') ? 'modal-dialog-centered' : undefined
      }
      onClosed={onClosed}
      modalClassName={className}
      unmountOnClose
      isOpen={isOpen}
      toggle={onDismissClick}
    >
      <ModalHeader
        onDismissClick={onDismissClick}
        headerExtra={headerExtra}
      >
        {title}
      </ModalHeader>
      <ModalBody>{children}</ModalBody>
    </Modal>
  )
}

export default ModalDefault
