import Loader from 'components/Loader'
import PanelSearch from 'components/PanelSearch'
import Tooltip from 'components/Tooltip'
import Flex from 'components/base/grid/Flex'
import Row from 'components/base/grid/Row'
import {
  closeModal,
  openConfirm,
  openModal,
} from 'components/modals/base/Modal'
import { toast } from 'project/toast'
import React, { FC } from 'react'
import moment from 'moment'
import { skipToken } from '@reduxjs/toolkit/query'
import Utils from 'common/utils/utils'
import getUserDisplayName from 'common/utils/getUserDisplayName'
import { useGetUsersQuery } from 'common/services/useUser'
import {
  useDeleteMasterApiKeyMutation,
  useGetMasterApiKeysQuery,
} from 'common/services/useMasterApiKey'
import { MasterApiKey } from 'common/types/responses'
import IconButton from 'components/base/IconButton'
import JSONReference from 'components/JSONReference'
import PageTitle from 'components/PageTitle'
import Button from 'components/base/forms/Button'
import Icon from 'components/icons/Icon'
import Switch from 'components/Switch'
import CreateAPIKey from './CreateAPIKey'

type ManagementAPIKeysProps = {
  organisationId: number
}

const ManagementAPIKeys: FC<ManagementAPIKeysProps> = ({ organisationId }) => {
  // Owners are matched against the organisation's users.
  const { data: orgUsers } = useGetUsersQuery(
    organisationId ? { organisationId } : skipToken,
  )
  const { data, isFetching } = useGetMasterApiKeysQuery(
    organisationId ? { organisationId } : skipToken,
  )
  const [deleteKey] = useDeleteMasterApiKeyMutation()
  const apiKeys = data?.results
  const showCreatedBy = Utils.getFlagsmithHasFeature(
    'organisation_api_keys_created_by',
  )

  const createAPIKey = () =>
    openModal(
      'New Management API Key',
      <CreateAPIKey organisationId={organisationId} onSuccess={() => {}} />,
      'p-0 side-modal',
    )

  const editAPIKey = (key: MasterApiKey) =>
    openModal(
      `${key.name} API Key`,
      <CreateAPIKey
        isEdit
        organisationId={organisationId}
        masterAPIKey={key.id}
        prefix={key.prefix}
        onSuccess={() => {
          closeModal()
          toast('API key Updated')
        }}
      />,
      'p-0 side-modal',
    )

  const remove = (key: MasterApiKey) =>
    openConfirm({
      body: (
        <div>
          This will revoke the API key <strong>{key.name}</strong> ({key.prefix}
          *****************). This change cannot be undone.
        </div>
      ),
      onYes: () => {
        deleteKey({ organisationId, prefix: key.prefix })
      },
      title: 'Revoke the API key',
      yesText: 'Confirm',
    })

  return (
    <div>
      <JSONReference
        className='mt-4'
        hideCondensedButton
        title={'API Keys'}
        json={apiKeys}
      />
      <div className='mt-4'>
        <PageTitle
          level={2}
          title='API keys'
          cta={
            <Button onClick={createAPIKey} disabled={isFetching}>
              Create API Key
            </Button>
          }
        >
          {`API keys are used to authenticate with the Management API. `}
          <Button
            theme='text'
            href='https://docs.flagsmith.com/integrations/terraform#terraform-api-key'
            target='_blank'
            className='fw-normal'
          >
            Learn about API Keys.
          </Button>
        </PageTitle>
      </div>
      {(isFetching || !orgUsers) && (
        <div className='text-center'>
          <Loader />
        </div>
      )}
      {!!apiKeys?.length && !!orgUsers && (
        <PanelSearch
          className='no-pad'
          items={apiKeys}
          header={
            <Row className='table-header'>
              <Flex className='table-column px-3'>API Keys</Flex>
              <Flex className='table-column'>Created</Flex>
              {showCreatedBy && (
                <Flex className='table-column'>
                  <Tooltip title='Created by' place='right'>
                    This field may be blank if the key was created before this
                    information was tracked, or if the user has since left the
                    organisation.
                  </Tooltip>
                </Flex>
              )}
              <Flex className='table-column'>Is Admin</Flex>
              <Flex className='table-column'>Active</Flex>
              <div
                className='table-column text-center'
                style={{ width: '80px' }}
              >
                Remove
              </div>
            </Row>
          }
          renderRow={(v: MasterApiKey) => {
            if (v.revoked) return null
            const createdByUser = v.created_by
              ? orgUsers.find((u) => u.id === v.created_by)
              : undefined
            return (
              <Row
                className='list-item'
                key={v.id}
                onClick={() => editAPIKey(v)}
              >
                <Flex className='table-column px-3'>
                  <div className='font-weight-medium mb-1'>{v.name}</div>
                  <div className='list-item-subtitle'>
                    <div>{v.prefix}*****************</div>
                  </div>
                </Flex>
                <Flex className='table-column fs-small lh-sm'>
                  {moment(v.created).format('Do MMM YYYY HH:mma')}
                </Flex>
                {showCreatedBy && (
                  <Flex className='table-column fs-small lh-sm'>
                    {getUserDisplayName(createdByUser, '-')}
                  </Flex>
                )}
                <Flex className='table-column fs-small lh-sm'>
                  <Switch checked={v.is_admin} disabled={true} />
                </Flex>
                <Flex className='table-column fs-small lh-sm'>
                  {v.has_expired ? (
                    <div className='ml-1'>
                      <Tooltip title={<Icon name='close-circle' />}>
                        This API key has expired
                      </Tooltip>
                    </div>
                  ) : (
                    <span className='ml-1'>
                      <Icon name='checkmark-circle' fill='#27AB95' width={28} />
                    </span>
                  )}
                </Flex>
                <div
                  className='table-column  text-center'
                  style={{ width: '80px' }}
                >
                  <IconButton
                    variant='secondary'
                    size='large'
                    aria-label={`Delete API key ${v.name}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      remove(v)
                    }}
                  >
                    <Icon width={20} name='trash-2' />
                  </IconButton>
                </div>
              </Row>
            )
          }}
        />
      )}
    </div>
  )
}

export default ManagementAPIKeys
