import FormGroup from 'components/base/grid/FormGroup'
import React, { FC } from 'react'
import { Link } from 'react-router-dom'
import Button from 'components/base/forms/Button'
import SettingTitle from 'components/SettingTitle'

type DeleteIdentitySectionProps = {
  identitiesUrl: string
  onDelete: () => void
}

export const DeleteIdentitySection: FC<DeleteIdentitySectionProps> = ({
  identitiesUrl,
  onDelete,
}) => (
  <FormGroup className='mt-5'>
    <SettingTitle danger>Delete Identity</SettingTitle>
    <FormGroup className='mt-4'>
      <p className='fs-small col-lg-8 lh-sm'>
        Deleting this identity will delete all of their stored traits, and any
        identity overrides that you have configured. The identity will be
        recreated if it is identified when identified via your Flagsmith
        integration again. You can also recreate it in the dashboard from the{' '}
        <Link to={identitiesUrl}>Identities Page</Link>.
      </p>
      <Button id='delete-identity-btn' onClick={onDelete} theme='danger'>
        Delete Identity
      </Button>
    </FormGroup>
  </FormGroup>
)
