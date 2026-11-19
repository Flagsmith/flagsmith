import { FC, ReactNode } from 'react'
import { Modal, ModalBody } from 'reactstrap'
import classNames from 'classnames'
import ModalHeader from 'components/modals/base/ModalHeader'
import './CenteredModal.scss'

export type CenteredModalSize = 'wide' | 'small'

type CenteredModalProps = {
  isOpen: boolean
  title: ReactNode
  onClose: () => void
  children: ReactNode
  className?: string
  // For content that brings its own body and footer padding
  bodyClassName?: string
  size?: CenteredModalSize
}

const CenteredModal: FC<CenteredModalProps> = ({
  bodyClassName,
  children,
  className,
  isOpen,
  onClose,
  size = 'wide',
  title,
}) => (
  <Modal
    className={classNames(
      'modal-dialog-centered centered-modal',
      `centered-modal--${size}`,
      className,
    )}
    isOpen={isOpen}
    toggle={onClose}
    unmountOnClose
  >
    <ModalHeader onDismissClick={onClose}>{title}</ModalHeader>
    <ModalBody className={bodyClassName}>{children}</ModalBody>
  </Modal>
)

export default CenteredModal
