import React, { FC, useState } from 'react'
import PageTitle from 'components/PageTitle'
import Button from 'components/base/forms/Button'
import Constants from 'common/constants'
import Permission from 'common/providers/Permission'
import FeatureLimitAlert from 'components/modals/create-feature/components/FeatureLimitAlert'
import { ProjectPermission } from 'common/types/permissions.types'

type FeaturesPageHeaderProps = {
  onCreateFeature: () => void
  readOnly: boolean
  projectId: number
  title?: string
  extraActions?: React.ReactNode
}

export const FeaturesPageHeader: FC<FeaturesPageHeaderProps> = ({
  extraActions,
  onCreateFeature,
  projectId,
  readOnly,
  title = 'Features',
}) => {
  const [featureLimitAlert, setFeatureLimitAlert] = useState({
    limit: 0,
    percentage: 0,
  })

  return (
    <>
      <FeatureLimitAlert
        projectId={projectId}
        onChange={setFeatureLimitAlert}
      />
      <PageTitle
        title={title}
        cta={
          <div className='d-flex flex-column flex-md-row flex-md-nowrap gap-2 align-items-stretch align-items-md-center justify-content-md-end'>
            {extraActions}
            <Permission
              level='project'
              permission={ProjectPermission.CREATE_FEATURE}
              id={projectId}
              showTooltip
              permissionName='Create Feature'
            >
              {({ permission: perm }) => (
                <Button
                  disabled={
                    !perm || readOnly || featureLimitAlert.percentage >= 100
                  }
                  data-test='show-create-feature-btn'
                  id='show-create-feature-btn'
                  onClick={onCreateFeature}
                >
                  Create Feature
                </Button>
              )}
            </Permission>
          </div>
        }
      >
        View and manage{' '}
        <Tooltip
          title={
            <Button className='fw-normal' theme='text'>
              feature flags
            </Button>
          }
          place='right'
        >
          {Constants.strings.FEATURE_FLAG_DESCRIPTION}
        </Tooltip>{' '}
        and{' '}
        <Tooltip
          title={
            <Button className='fw-normal' theme='text'>
              remote config
            </Button>
          }
          place='right'
        >
          {Constants.strings.REMOTE_CONFIG_DESCRIPTION}
        </Tooltip>{' '}
        for your selected environment.
      </PageTitle>
    </>
  )
}