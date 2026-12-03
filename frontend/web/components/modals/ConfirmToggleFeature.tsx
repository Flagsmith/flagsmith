import { closeModal } from './base/Modal'
import { useCurrentEnvironment } from 'common/hooks/useCurrentProject'
import React, { FC } from 'react'
import Format from 'common/utils/format'
import { Environment, FeatureState, ProjectFlag } from 'common/types/responses'
import Button from 'components/base/forms/Button'
import ModalHR from './ModalHR'

type ConfirmToggleFeatureType = {
  environmentFlag?: FeatureState
  projectFlag: ProjectFlag
  environmentId: string
  identity?: string
  identityName?: string
  cb: (environments: Environment[]) => void
  // Defaults to closing the global modal
  onClose?: () => void
}

const ConfirmToggleFeature: FC<ConfirmToggleFeatureType> = ({
  cb,
  environmentFlag,
  environmentId,
  identity,
  identityName,
  onClose = closeModal,
  projectFlag,
}) => {
  const isEnabled = environmentFlag?.enabled
  const environment = useCurrentEnvironment(environmentId)

  return (
    <div id='confirm-toggle-feature-modal'>
      <div className='modal-body'>
        <div>
          This will turn{' '}
          <strong>{Format.enumeration.get(projectFlag.name)}</strong>{' '}
          {isEnabled ? (
            <span className='feature--off'>
              <strong>"Off"</strong>
            </span>
          ) : (
            <span className='feature--on'>
              <strong>"On"</strong>
            </span>
          )}{' '}
          for
          <br />
          <strong>{environment?.name}</strong>
          {identity && (
            <span>
              {' '}
              user <strong>{identityName}.</strong>
              {' Any segment overrides for this feature will now be ignored.'}
            </span>
          )}
        </div>
      </div>
      <ModalHR />
      <div className='modal-footer'>
        <Button theme='secondary' className='mr-2' onClick={onClose}>
          Cancel
        </Button>
        <Button
          onClick={() => {
            onClose()
            cb(environment ? [environment] : [])
          }}
          className='btn btn-primary'
          id='confirm-toggle-feature-btn'
        >
          Confirm
        </Button>
      </div>
    </div>
  )
}

export default ConfirmToggleFeature
