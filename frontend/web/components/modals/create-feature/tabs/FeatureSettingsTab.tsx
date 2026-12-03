import { closeModal, openModal2 } from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import { useAppDispatch } from 'common/hooks/useAppDispatch'
import React, { FC, useEffect, useState } from 'react'
import FieldLabel from 'components/base/forms/FieldLabel'
import { ProjectFlag } from 'common/types/responses'
import Constants from 'common/constants'
import InfoMessage from 'components/InfoMessage'
import { FeatureExperimentFreeze } from 'common/hooks/useFeatureExperimentFreeze'
import ExperimentFreezeNotice from 'components/modals/create-feature/components/ExperimentFreezeNotice'
import InputGroup from 'components/base/forms/InputGroup'
import AddEditTags from 'components/tags/AddEditTags'
import AddMetadataToEntity from 'components/metadata/AddMetadataToEntity'
import { useHasPermission } from 'common/providers/Permission'
import FlagOwners from 'components/FlagOwners'
import FlagOwnerGroups from 'components/FlagOwnerGroups'
import PlanBasedBanner from 'components/PlanBasedAccess'
import { useGetProjectQuery } from 'common/services/useProject'
import {
  useAddFlagGroupOwnersMutation,
  useAddFlagOwnersMutation,
  useGetProjectFlagQuery,
  useRemoveFlagGroupOwnersMutation,
  useRemoveFlagOwnersMutation,
} from 'common/services/useProjectFlag'
import Switch from 'components/Switch'
import Tooltip from 'components/Tooltip'
import Icon from 'components/icons/Icon'
import JSONReference from 'components/JSONReference'
import ModalHR from 'components/modals/ModalHR'
import Button from 'components/base/forms/Button'
import Utils from 'common/utils/utils'
import FormGroup from 'components/base/grid/FormGroup'
import Row from 'components/base/grid/Row'
import { useCurrentOrganisation } from 'common/hooks/useCurrentOrganisation'
import { ProjectPermission } from 'common/types/permissions.types'
import { getSupportedContentType } from 'common/services/useSupportedContentType'
import ConfirmRemoveFeature from 'components/modals/ConfirmRemoveFeature'
import { useRemoveFeatureWithToast } from 'components/pages/features/hooks/useRemoveFeatureWithToast'

type FeatureSettingsTabProps = {
  identity?: string
  projectId: number | string
  environmentId?: string
  freeze?: FeatureExperimentFreeze
  projectFlag: ProjectFlag | null
  isSaving?: boolean
  invalid?: boolean
  hasMetadataRequired?: boolean
  ownerIds?: number[]
  groupOwnerIds?: number[]
  onOwnerIdsChange?: (ids: number[]) => void
  onGroupOwnerIdsChange?: (ids: number[]) => void
  onChange: (projectFlag: ProjectFlag) => void
  onHasMetadataRequiredChange: (hasMetadataRequired: boolean) => void
  onSaveSettings?: () => void
}

const FeatureSettingsTab: FC<FeatureSettingsTabProps> = ({
  environmentId,
  freeze,
  groupOwnerIds,
  hasMetadataRequired,
  identity,
  invalid,
  isSaving,
  onChange,
  onGroupOwnerIdsChange,
  onHasMetadataRequiredChange,
  onOwnerIdsChange,
  onSaveSettings,
  ownerIds,
  projectFlag,
  projectId,
}) => {
  const dispatch = useAppDispatch()
  const organisation = useCurrentOrganisation()
  const [featureContentType, setFeatureContentType] = useState<any>({})

  const metadataEnable = Utils.getPlansPermission('METADATA')
  const isEdit = !!projectFlag?.id
  const numericProjectId =
    typeof projectId === 'string' ? parseInt(projectId, 10) : projectId

  const { data: project } = useGetProjectQuery(
    { id: numericProjectId },
    { skip: !projectId },
  )
  const enforceFeatureOwners = !!project?.enforce_feature_owners

  const { data: flagData } = useGetProjectFlagQuery(
    { id: projectFlag?.id ?? 0, project: numericProjectId },
    { skip: !projectFlag?.id },
  )
  const [addOwners] = useAddFlagOwnersMutation()
  const [removeOwners] = useRemoveFlagOwnersMutation()
  const [addGroupOwners] = useAddFlagGroupOwnersMutation()
  const [removeGroupOwners] = useRemoveFlagGroupOwnersMutation()

  useEffect(() => {
    if (metadataEnable && organisation) {
      getSupportedContentType(
        { dispatch },
        {
          organisation_id: organisation.id,
        },
      ).then((res) => {
        const contentType = Utils.getContentType(res.data, 'model', 'feature')
        setFeatureContentType(contentType)
      })
    }
  }, [dispatch, metadataEnable, organisation])

  const { permission: createFeature } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.CREATE_FEATURE,
  })
  const { permission: deleteFeature } = useHasPermission({
    id: projectId,
    level: 'project',
    permission: ProjectPermission.DELETE_FEATURE,
  })
  const [removeFeature] = useRemoveFeatureWithToast()

  const handleRemove = () => {
    if (!projectFlag) return
    openModal2(
      'Remove Feature',
      <ConfirmRemoveFeature
        projectFlag={projectFlag}
        cb={() => {
          removeFeature(projectFlag, numericProjectId, {
            onSuccess: closeModal,
          }).catch(() => {
            // toast already shown by useRemoveFeatureWithToast
          })
        }}
      />,
      'p-0',
    )
  }

  if (!createFeature && !deleteFeature) {
    return (
      <InfoMessage>
        <div
          dangerouslySetInnerHTML={{
            __html: Constants.projectPermissions(
              ProjectPermission.CREATE_FEATURE,
            ),
          }}
        />
      </InfoMessage>
    )
  }

  if (!projectFlag) {
    return null
  }

  return (
    <div className={`${identity ? 'mx-3' : ''}`}>
      {!createFeature && (
        <InfoMessage>
          <div
            dangerouslySetInnerHTML={{
              __html: Constants.projectPermissions(
                ProjectPermission.CREATE_FEATURE,
              ),
            }}
          />
        </InfoMessage>
      )}
      {createFeature && (
        <>
          {freeze?.isFrozen && freeze.experiment && environmentId && (
            <ExperimentFreezeNotice
              experiment={freeze.experiment}
              projectId={projectId}
              environmentId={environmentId}
            />
          )}
          {!identity && projectFlag?.tags && (
            <FormGroup className='mb-3 setting'>
              <div className='form-group'>
                <FieldLabel tooltip={Constants.strings.TAGS_DESCRIPTION}>
                  Tags
                </FieldLabel>
                <AddEditTags
                  readOnly={!!identity || !createFeature}
                  projectId={`${projectId}`}
                  value={projectFlag.tags}
                  onChange={(tags) => onChange({ ...projectFlag, tags })}
                />
              </div>
            </FormGroup>
          )}
          {metadataEnable &&
            featureContentType?.id &&
            !identity &&
            organisation && (
              <>
                <label className='mt-1'>Custom Fields</label>
                <AddMetadataToEntity
                  organisationId={organisation.id}
                  projectId={
                    typeof projectId === 'string'
                      ? parseInt(projectId, 10)
                      : projectId
                  }
                  entityId={projectFlag?.id}
                  entityContentType={featureContentType?.id}
                  entity={featureContentType?.model}
                  setHasMetadataRequired={onHasMetadataRequiredChange}
                  onChange={(metadata) =>
                    onChange({ ...projectFlag, metadata })
                  }
                />
              </>
            )}
          {!identity && projectFlag?.id && createFeature && (
            <>
              <FormGroup className='mb-3 setting'>
                <FlagOwners
                  selectedIds={(flagData?.owners ?? []).map((o) => o.id)}
                  onAdd={(id) =>
                    addOwners({
                      feature_id: projectFlag.id,
                      project_id: numericProjectId,
                      user_ids: [id],
                    })
                  }
                  onRemove={(id) =>
                    removeOwners({
                      feature_id: projectFlag.id,
                      project_id: numericProjectId,
                      user_ids: [id],
                    })
                      .unwrap()
                      .catch((e) =>
                        toast(
                          e?.data?.[0] || 'Failed to remove owner.',
                          'danger',
                        ),
                      )
                  }
                />
              </FormGroup>
              <FormGroup className='mb-3 setting'>
                <FlagOwnerGroups
                  selectedIds={(flagData?.group_owners ?? []).map((g) => g.id)}
                  onAdd={(id) =>
                    addGroupOwners({
                      feature_id: projectFlag.id,
                      group_ids: [id],
                      project_id: numericProjectId,
                    })
                  }
                  onRemove={(id) =>
                    removeGroupOwners({
                      feature_id: projectFlag.id,
                      group_ids: [id],
                      project_id: numericProjectId,
                    })
                      .unwrap()
                      .catch((e) =>
                        toast(
                          e?.data?.[0] || 'Failed to remove group owner.',
                          'danger',
                        ),
                      )
                  }
                />
              </FormGroup>
              <PlanBasedBanner
                className='mb-3'
                feature={'FLAG_OWNERS'}
                theme={'description'}
              />
            </>
          )}
          {!identity &&
            !projectFlag?.id &&
            enforceFeatureOwners &&
            onOwnerIdsChange &&
            onGroupOwnerIdsChange && (
              <>
                <FormGroup className='mb-3 setting'>
                  <FlagOwners
                    selectedIds={ownerIds ?? []}
                    onAdd={(id: number) =>
                      onOwnerIdsChange([...(ownerIds ?? []), id])
                    }
                    onRemove={(id: number) =>
                      onOwnerIdsChange(
                        (ownerIds ?? []).filter((uid) => uid !== id),
                      )
                    }
                  />
                </FormGroup>
                <FormGroup className='mb-3 setting'>
                  <FlagOwnerGroups
                    selectedIds={groupOwnerIds ?? []}
                    onAdd={(id: number) =>
                      onGroupOwnerIdsChange([...(groupOwnerIds ?? []), id])
                    }
                    onRemove={(id: number) =>
                      onGroupOwnerIdsChange(
                        (groupOwnerIds ?? []).filter((gid) => gid !== id),
                      )
                    }
                  />
                </FormGroup>
                <PlanBasedBanner
                  className='mb-3'
                  feature={'FLAG_OWNERS'}
                  theme={'description'}
                />
              </>
            )}
          <FormGroup className='mb-3 setting'>
            <InputGroup
              value={projectFlag?.description || ''}
              data-test='featureDesc'
              inputProps={{
                className: 'full-width',
                name: 'featureDesc',
                readOnly: !!identity,
              }}
              onChange={(e: InputEvent) =>
                onChange({
                  ...projectFlag,
                  description: Utils.safeParseEventValue(e),
                })
              }
              type='text'
              title={identity ? 'Description' : 'Description (optional)'}
              placeholder="e.g. 'This determines what size the header is' "
            />
          </FormGroup>

          {!identity && (
            <FormGroup className='mb-3 mt-3 setting'>
              <Row>
                <Switch
                  checked={projectFlag?.is_server_key_only || false}
                  onChange={(is_server_key_only) =>
                    onChange({ ...projectFlag, is_server_key_only })
                  }
                  disabled={!!freeze?.isFrozen}
                  className='ml-0'
                />
                <Tooltip
                  title={
                    <label className='cols-sm-2 control-label mb-0 ml-3'>
                      Server-side only <Icon name='info-outlined' />
                    </label>
                  }
                >
                  Prevent this feature from being accessed with client-side
                  SDKs.
                </Tooltip>
              </Row>
            </FormGroup>
          )}

          {!identity && isEdit && (
            <FormGroup className='mb-3 setting'>
              <Row>
                <Switch
                  checked={projectFlag?.is_archived || false}
                  onChange={(is_archived) =>
                    onChange({ ...projectFlag, is_archived })
                  }
                  disabled={!!freeze?.isFrozen}
                  className='ml-0'
                />
                <Tooltip
                  title={
                    <label className='cols-sm-2 control-label mb-0 ml-3'>
                      Archived <Icon name='info-outlined' />
                    </label>
                  }
                >
                  {`Archiving a flag allows you to filter out flags from the
                Flagsmith dashboard that are no longer relevant.
                <br />
                An archived flag will still return as normal in all SDK
                endpoints.`}
                </Tooltip>
              </Row>
            </FormGroup>
          )}
        </>
      )}

      {!identity && isEdit && (
        <FormGroup className='mb-3 setting'>
          <Row space>
            <div className='col-md-8'>
              <label className='cols-sm-2 control-label mb-0'>
                Remove Feature
              </label>
              <p className='fs-small lh-sm mb-0'>
                This will remove the feature for all environments. This action
                cannot be undone.
              </p>
            </div>
            <Button
              theme='danger'
              disabled={!deleteFeature}
              onClick={handleRemove}
            >
              Remove Feature
            </Button>
          </Row>
        </FormGroup>
      )}

      {onSaveSettings && (
        <>
          <JSONReference
            className='mb-3'
            showNamesButton
            title={'Feature'}
            json={projectFlag}
          />
          <ModalHR className='mt-4' />
          {isEdit && (
            <div className='text-right mt-3'>
              {createFeature && (
                <>
                  <p className='text-right modal-caption fs-small lh-sm'>
                    This will save the above settings{' '}
                    <strong>all environments</strong>.
                  </p>
                  <Button
                    onClick={onSaveSettings}
                    data-test='update-feature-btn'
                    id='update-feature-btn'
                    disabled={
                      isSaving ||
                      !projectFlag.name ||
                      invalid ||
                      hasMetadataRequired
                    }
                  >
                    {isSaving ? 'Updating' : 'Update Settings'}
                  </Button>
                </>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default FeatureSettingsTab
