import React, { FC } from 'react'
import { Identity } from 'common/types/responses'
import EditIdentity from 'components/EditIdentity'
import IdentifierString from 'components/IdentifierString'
import PageTitle from 'components/PageTitle'
import Tooltip from 'components/Tooltip'

type IdentityPageHeaderProps = {
  identity: Identity
  environmentId: string
  showAliases: boolean
}

export const IdentityPageHeader: FC<IdentityPageHeaderProps> = ({
  environmentId,
  identity,
  showAliases,
}) => (
  <PageTitle
    title={
      <div className='h5'>
        Identifier:{' '}
        <span className='fw-normal'>
          <IdentifierString value={identity.identifier} />
        </span>
        {showAliases && (
          <h6 className='d-flex mb-0 align-items-baseline gap-1'>
            <Tooltip title={<span className='user-select-none'>Alias: </span>}>
              Aliases allow you to add searchable names to an identity
            </Tooltip>
            <EditIdentity data={identity} environmentId={environmentId} />
          </h6>
        )}
        <div className='text-nowrap fs-regular fw-normal mt-2'>
          View and manage feature states and traits for this identity.
        </div>
      </div>
    }
  />
)
