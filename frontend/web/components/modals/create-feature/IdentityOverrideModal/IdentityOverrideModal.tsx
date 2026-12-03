import { closeModal, openConfirm } from 'components/modals/base/Modal'
import React, { FC, useEffect, useState } from 'react'
import cloneDeep from 'lodash/cloneDeep'
import noop from 'lodash/noop'
import { FeatureState, ProjectFlag } from 'common/types/responses'
import { useProjectEnvironments } from 'common/hooks/useProjectEnvironments'
import { useHasPermission } from 'common/providers/Permission'
import { setInterceptClose } from 'components/modals/base/ModalDefault'
import { saveFeatureWithValidation } from 'components/saveFeatureWithValidation'
import ModalHR from 'components/modals/ModalHR'
import Utils from 'common/utils/utils'
import CreateFeatureTab from 'components/modals/create-feature/tabs/CreateFeatureTab'
import IdentitySaveFooter from 'components/modals/create-feature/components/IdentitySaveFooter'
import { useSaveIdentityOverride } from './useSaveIdentityOverride'

type IdentityOverrideModalProps = {
  environmentId: string
  projectId: number
  identityId: string
  identityName: string
  projectFlag: ProjectFlag
  environmentState: FeatureState
  // What the row shows: the identity's override, else the state it resolves to
  featureState: FeatureState
}

const confirmDiscard = () =>
  new Promise<boolean>((resolve) =>
    openConfirm({
      body: 'Closing this will discard your unsaved changes.',
      noText: 'Cancel',
      onNo: () => resolve(false),
      onYes: () => resolve(true),
      title: 'Discard changes',
      yesText: 'Ok',
    }),
  )

const IdentityOverrideModal: FC<IdentityOverrideModalProps> = ({
  environmentId,
  environmentState,
  featureState,
  identityId,
  identityName,
  projectFlag,
  projectId,
}) => {
  const [edited, setEdited] = useState(() => cloneDeep(featureState))
  const [hasChanges, setHasChanges] = useState(false)
  const { getEnvironment } = useProjectEnvironments(projectId)
  const { permission: savePermission } = useHasPermission({
    id: environmentId,
    level: 'environment',
    permission: Utils.getOverridePermission('identity').permission,
    tags: projectFlag.tags,
  })
  const { isError, isSaving, save } = useSaveIdentityOverride(environmentId)

  useEffect(() => {
    setInterceptClose(hasChanges ? confirmDiscard : null)
    return () => setInterceptClose(null)
  }, [hasChanges])

  const onSave = saveFeatureWithValidation(() => {
    if (isSaving) return
    save({
      edited,
      environmentState,
      identityId,
      projectFlag,
      stored: featureState,
    })
      .then(() => {
        setHasChanges(false)
        closeModal()
      })
      // The hook's isError shows the failure
      .catch(noop)
  })

  return (
    <div id='create-feature-modal'>
      <CreateFeatureTab
        projectId={projectId}
        error={null}
        featureState={environmentState}
        storedFeatureState={featureState}
        overrideFeatureState={edited}
        projectFlag={projectFlag}
        identity={identityId}
        onEnvironmentFlagChange={(changes) => {
          setEdited((prev) => ({ ...prev, ...changes }))
          setHasChanges(true)
        }}
        // The feature's own settings are read only here
        onProjectFlagChange={noop}
        onHasMetadataRequiredChange={noop}
        featureError={
          isError ? 'Failed to update the override. Please try again.' : ''
        }
      />
      <ModalHR className='my-4 mx-3' />
      <IdentitySaveFooter
        identityName={identityName}
        environmentName={getEnvironment(environmentId)?.name ?? ''}
        savePermission={savePermission}
        isSaving={isSaving}
        projectFlagName={projectFlag.name}
        invalid={Utils.calculateControl(projectFlag.multivariate_options) < 0}
        onSave={() => onSave()}
      />
    </div>
  )
}

export default IdentityOverrideModal
