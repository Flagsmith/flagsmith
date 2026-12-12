import React, { FC, ReactNode } from 'react'
import ModalClose from './ModalClose'
import ModalHR from 'components/modals/ModalHR'

type ModalHeaderType = {
  children: ReactNode
  onDismissClick: () => void
  headerExtra?: ReactNode
}

const ModalHeader: FC<ModalHeaderType> = ({
  children,
  headerExtra,
  onDismissClick,
}) => {
  return (
    <>
      <div className='modal-header'>
        <h5 className='modal-title'>{children}</h5>
        <div className='d-flex align-items-center gap-1'>
          {headerExtra}
          <ModalClose onClick={onDismissClick} />
        </div>
      </div>
      <ModalHR />
    </>
  )
}

export default ModalHeader
