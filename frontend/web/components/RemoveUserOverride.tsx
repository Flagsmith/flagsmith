import { openModal2 } from './modals/base/Modal'
import React from 'react'
import ConfirmRemoveFeature from './modals/ConfirmRemoveFeature'
import { ProjectFlag } from 'common/types/responses'

export const removeUserOverride = ({
  identifier,
  onConfirm,
  projectFlag,
}: {
  identifier: string
  projectFlag: ProjectFlag
  onConfirm: () => void
}) => {
  openModal2(
    'Reset User Feature',
    <ConfirmRemoveFeature
      identity={identifier}
      projectFlag={projectFlag}
      cb={onConfirm}
    />,
  )
}
