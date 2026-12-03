import Input from 'components/base/forms/Input'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import { openConfirm } from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import React, { ChangeEvent, FC, useEffect, useState } from 'react'
import moment from 'moment'
import { skipToken } from '@reduxjs/toolkit/query'
import Utils from 'common/utils/utils'
import Token from 'components/Token'
import PlanBasedBanner from 'components/PlanBasedAccess'
import Button from 'components/base/forms/Button'
import FieldLabel from 'components/base/forms/FieldLabel'
import DateSelect from 'components/DateSelect'
import Icon from 'components/icons/Icon'
import Switch from 'components/Switch'
import MyRoleSelect from 'components/MyRoleSelect'
import SuccessMessage from 'components/messages/SuccessMessage'
import {
  setInterceptClose,
  setModalTitle,
} from 'components/modals/base/ModalDefault'
import { useCreateRoleMasterApiKeyMutation } from 'common/services/useRoleMasterApiKey'
import {
  useDeleteMasterAPIKeyWithMasterAPIKeyRolesMutation,
  useGetMasterAPIKeyWithMasterAPIKeyRolesQuery,
  useGetRolesMasterAPIKeyWithMasterAPIKeyRolesQuery,
  useUpdateMasterAPIKeyWithMasterAPIKeyRolesMutation,
} from 'common/services/useMasterAPIKeyWithMasterAPIKeyRole'
import { useCreateMasterApiKeyMutation } from 'common/services/useMasterApiKey'

type SelectedRole = { id: number; name: string }

type CreateAPIKeyProps = {
  organisationId: number
  onSuccess: () => void
  // Set when editing an existing key.
  isEdit?: boolean
  masterAPIKey?: string
  prefix?: string
}

const CreateAPIKey: FC<CreateAPIKeyProps> = ({
  isEdit,
  masterAPIKey,
  onSuccess,
  organisationId,
  prefix,
}) => {
  const [name, setName] = useState('')
  const [isAdmin, setIsAdmin] = useState(true)
  const [expiryDate, setExpiryDate] = useState<string | null>(null)
  const [roles, setRoles] = useState<SelectedRole[]>([])
  const [showRoles, setShowRoles] = useState(false)
  const [key, setKey] = useState('')

  const keyArgs =
    isEdit && prefix ? { org_id: organisationId, prefix } : skipToken
  const { data: existing } =
    useGetMasterAPIKeyWithMasterAPIKeyRolesQuery(keyArgs)
  const { data: existingRoles } =
    useGetRolesMasterAPIKeyWithMasterAPIKeyRolesQuery(keyArgs)
  const [createKey, { isLoading: isCreating }] = useCreateMasterApiKeyMutation()
  const [updateKey, { isLoading: isUpdating }] =
    useUpdateMasterAPIKeyWithMasterAPIKeyRolesMutation()
  const [createRoleKey] = useCreateRoleMasterApiKeyMutation()
  const [deleteRoleKey] = useDeleteMasterAPIKeyWithMasterAPIKeyRolesMutation()
  const isSaving = isCreating || isUpdating

  useEffect(() => {
    if (!existing) return
    setName(existing.name)
    setIsAdmin(existing.is_admin)
    setExpiryDate(existing.expiry_date)
  }, [existing])

  useEffect(() => {
    if (existingRoles) setRoles(existingRoles.results)
  }, [existingRoles])

  // A new key is shown once, so closing asks for confirmation.
  useEffect(() => {
    if (isEdit) return
    setInterceptClose(() =>
      key
        ? new Promise((resolve) => {
            openConfirm({
              body: 'Please confirm you have a copy of the API key prior to closing.',
              noText: 'Cancel',
              onNo: () => resolve(false),
              onYes: () => resolve(true),
              title: 'Confirm saved API key',
              yesText: 'Confirm',
            })
          })
        : Promise.resolve(true),
    )
    return () => setInterceptClose(null)
  }, [isEdit, key])

  const create = async () => {
    const res = await createKey({
      body: {
        expiry_date: expiryDate,
        is_admin: isAdmin,
        name,
        organisation: organisationId,
      },
      organisationId,
    })
    if (!('data' in res) || !res.data) return
    const created = res.data
    setKey(created.key)
    setModalTitle('Save your new API key')
    roles.forEach((role) =>
      createRoleKey({
        body: { master_api_key: created.id },
        org_id: organisationId,
        role_id: role.id,
      }).then(() => toast('Role API Key was Created')),
    )
    onSuccess()
  }

  const update = async () => {
    if (!prefix) return
    const res = await updateKey({
      body: {
        expiry_date: expiryDate,
        is_admin: isAdmin,
        name,
        revoked: false,
      },
      org_id: organisationId,
      prefix,
    })
    if ('data' in res) onSuccess()
  }

  const removeRole = (roleId: number) => {
    if (isEdit && prefix) {
      deleteRoleKey({ org_id: organisationId, prefix, role_id: roleId }).then(
        () => toast('Role API Key was removed'),
      )
    }
    setRoles((prev) => prev.filter((v) => v.id !== roleId))
  }

  const addRole = (role: SelectedRole) => {
    const add = () =>
      setRoles((prev) => [...prev, { id: role.id, name: role.name }])
    if (isEdit && masterAPIKey) {
      createRoleKey({
        body: { master_api_key: masterAPIKey },
        org_id: organisationId,
        role_id: role.id,
      }).then(() => {
        toast('Role API Key was added')
        add()
      })
      return
    }
    add()
  }

  const buttonText = isEdit ? 'Update' : 'Create'
  const buttonSavingText = isEdit ? 'Updating' : 'Creating'

  return (
    <div className='modal-body flex flex-column flex-fill px-4'>
      {key ? (
        <div className='my-4'>
          <SuccessMessage>
            Your key has been created. Please keep a note of your API key once
            it's created, we do not store it.
          </SuccessMessage>
          <Token show token={key} />
        </div>
      ) : (
        <>
          <div>
            <Flex className='mb-3 mt-4'>
              <div>
                <label>Name</label>
              </div>
              <Input
                value={name}
                onChange={(e: ChangeEvent<HTMLInputElement>) =>
                  setName(Utils.safeParseEventValue(e))
                }
                isValid={!!name}
                type='text'
                inputClassName='input--wide'
                placeholder='e.g. Management API Key'
              />
            </Flex>
            <Row className='mb-3 mt-4 gap-2'>
              <label className='mb-0'>Is admin</label>
              <Switch
                onChange={() => setIsAdmin(!isAdmin)}
                checked={isAdmin}
                disabled={!Utils.getPlansPermission('RBAC') && isAdmin}
              />
              <PlanBasedBanner feature='RBAC' theme='badge' />
            </Row>
            <PlanBasedBanner
              feature='RBAC'
              theme='description'
              className='mb-4'
            />
            {!isAdmin && (
              <>
                <Row className='mb-3 mt-4'>
                  <label className='mr-2'>Roles:</label>
                  {roles.map((r) => (
                    <Row
                      key={r.id}
                      onClick={() => removeRole(r.id)}
                      className='chip'
                    >
                      <span className='font-weight-bold'>{r.name}</span>
                      <span className='chip-icon'>
                        <Icon name='close' width={18} />
                      </span>
                    </Row>
                  ))}
                </Row>
                <Row className='mb-3 mt-4'>
                  <Button theme='text' onClick={() => setShowRoles(!showRoles)}>
                    Select roles
                  </Button>
                  <div className='px-4'>
                    <MyRoleSelect
                      orgId={organisationId}
                      value={roles.map((v) => v.id)}
                      onAdd={(_id, role) => addRole(role)}
                      onRemove={removeRole}
                      isOpen={showRoles}
                      onToggle={() => setShowRoles(!showRoles)}
                    />
                  </div>
                </Row>
              </>
            )}
            <Flex>
              <div>
                <FieldLabel htmlFor='api-key-expiry'>Expiry</FieldLabel>
              </div>
              <DateSelect
                id='api-key-expiry'
                onChange={(date) => setExpiryDate(date?.toISOString() ?? null)}
                selected={expiryDate ? moment(expiryDate).toDate() : null}
                value={
                  expiryDate
                    ? `${moment(expiryDate).format('Do MMM YYYY hh:mma')}`
                    : 'Never'
                }
              />
            </Flex>
          </div>
          <div className='modal-footer my-5 p-0'>
            <Button
              disabled={!expiryDate}
              onClick={() => setExpiryDate(null)}
              theme='secondary'
              className='mr-2'
            >
              Clear Date
            </Button>
            <Button
              onClick={isEdit ? update : create}
              disabled={isSaving || !name || (!isAdmin && !roles.length)}
            >
              {isSaving ? buttonSavingText : buttonText}
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

export default CreateAPIKey
